import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BaseStore } from "@langchain/langgraph-checkpoint";
import { documentName } from "../app-text.js";
import type { ProgramBlock } from "../blocks/block-lists.js";
import { isCompared, type SourceGoal } from "../goal/goal-file.js";
import { goalHistory, type GoalHistoryEntry } from "../goal/goal-history.js";
import type { GoalDependencies, GoalInput } from "../goal/goal-service.js";
import {
  blockFile,
  GuardAnswerSchema,
  readGuards,
  type GuardArea,
  type GuardBrief,
} from "../goal/guard-prompts.js";
import { sha256Text } from "../steps/fingerprint.js";
import { acceptedCommit } from "../widening/widening-service.js";
import { foundGuards, keepFoundGuards, type FoundGuards } from "./found-guards.js";
import { decided } from "./goal-approval.js";
import { tryGuards } from "./guard-trial.js";
import {
  phaseGraph,
  type PhaseDependencies,
  type PhaseNodes,
  type PhaseWork,
} from "./phase-graph.js";

export type GuardDependencies = PhaseDependencies &
  Pick<GoalDependencies, "blocks" | "guarded" | "host" | "repositoryRoot" | "worktrees">;

export type GuardInput = PhaseWork & {
  /** The goal as its file has it. */
  readonly goal: SourceGoal;
  /** The thread's state, with the accepted source that everything is counted on. */
  readonly thread: GoalInput;
};

export type GuardEnd = {
  /** Why there are no guards; null when there are. */
  readonly reason: string | null;
  readonly spentMs: number;
  readonly jobs: readonly string[];
};

const mapFile = ".project/research/evidence-codebase.md";

/** What work toward any goal could harm, and what lies near this one or was harmed before. */
export function guardAreas(goal: SourceGoal, history: readonly GoalHistoryEntry[]): GuardArea[] {
  const broken = history.flatMap(({ outcome, stage, reason }) =>
    outcome === "rejected" && stage !== null && reason !== null
      ? [`${stage}: ${reason.replaceAll(/\s+/g, " ").slice(0, 200)}`]
      : [],
  );
  return [
    ...goal.areas.map((folder) => ({
      name: folder,
      about: `What the code in ${folder} does today, besides what the goal is about.`,
    })),
    {
      name: "neighbours",
      about: "The parts outside these folders that use them or that they use.",
    },
    {
      name: "costs",
      about: "What the app costs its users and its developers: size, memory, start, build, tests.",
    },
    {
      name: "people",
      about: "What people see, do and keep: screens, messages, settings and files they saved.",
    },
    { name: "safety", about: "Security, privacy and the licenses of what the app is made of." },
    {
      name: "shortcut",
      about: "What the cheapest wrong way to reach the goal's measure would harm.",
    },
    ...(broken.length === 0
      ? []
      : [{ name: "earlier", about: `What earlier tries broke: ${broken.slice(-10).join(" | ")}` }]),
  ];
}

/** What the harness checks of every change, whatever the goal. */
const checkedAlways = (goal: SourceGoal, met: readonly SourceGoal[]): string[] => [
  ...(isCompared(goal)
    ? [
        `The comparison with the released app, in screens and saved ${documentName}s: ` +
          goal.acceptance.comparison,
      ]
    : []),
  `Every test of ${goal.acceptance.tests.map(({ project }) => project).join(", ")} still runs and passes.`,
  ...met
    .filter(({ name }) => name !== goal.name)
    .map(({ name, title }) => `The earlier goal ${name}: ${title}`),
];

/** The programs that count, as files of a job's context, and what each block does. */
function countingBlocks(dependencies: GuardDependencies) {
  const programs = [...dependencies.blocks().values()].filter(
    (block): block is ProgramBlock => block.home !== "core" && block.places.includes("measure"),
  );
  const files = programs.flatMap(({ name, folder, files: own }) =>
    own.map((file) => [blockFile(name, file), readFileSync(join(folder, file), "utf8")] as const),
  );
  return {
    blocks: programs.map(({ name, does }) => ({ name, does })),
    files: Object.fromEntries(files),
  };
}

/**
 * Finds what work toward the goal may not make worse, once its intent and decisions are final: a
 * program lists what could be harmed, a job answers each with a guard or a reason, and the program
 * tries every guard on the accepted source and on a copy that is harmed. It is done again when the goal, the intent or the
 * decisions changed. What it found lies in the goal's records, for the person who looks at the goal.
 */
export async function findGuards(
  dependencies: GuardDependencies,
  input: GuardInput,
  signal: AbortSignal,
): Promise<GuardEnd> {
  const { store, log, guarded } = dependencies;
  const { goal, project, records, thread } = input;
  const { intent, decisions } = decided(project);
  const of = sha256Text(JSON.stringify([goal, intent, decisions]));
  if (foundGuards(records)?.of === of) return { reason: null, spentMs: 0, jobs: [] };
  const { over, sendBack, ask, start } = phaseGraph(dependencies, input, signal);
  const { blocks, files } = countingBlocks(dependencies);
  const history = await goalHistory(store as BaseStore, goal.name);
  const brief: Omit<GuardBrief, "findings"> = {
    goal,
    assessment: thread.goal.assessment!,
    areas: guardAreas(goal, history),
    checked: checkedAlways(goal, guarded()),
    blocks,
  };
  const map = join(project, mapFile);
  const context = {
    "INTENT.md": intent,
    "SYNTHESIS.md": decisions,
    ...(existsSync(map) ? { "codebase.md": readFileSync(map, "utf8") } : {}),
    ...files,
  };
  const nodes: PhaseNodes = {
    guards: (at) => {
      const { findings, tries } = at;
      const job = {
        kind: "goal-define" as const,
        asked: { kind: "find-guards" as const, brief: { ...brief, findings } },
        subject: `guards-${of.slice(0, 12)}`,
        commit: acceptedCommit(thread.accepted),
        context,
        writes: false,
        schema: GuardAnswerSchema,
        validate: () => [],
      };
      return ask(at, [job], async ([answer]) => {
        if (answer === undefined) return {};
        const { output } = answer;
        if (output.outcome === "stuck") return over(`no guards were found: ${output.summary}`);
        const read = readGuards(output, brief);
        if (read.problems.length > 0) return sendBack("guards", tries + 1, read.problems);
        const { problems, today } = await tryGuards(
          dependencies,
          thread,
          { ...goal, guards: [...(goal.guards ?? []), ...read.guards] },
          output.guards.map(({ harm }, at) => ({ guard: read.guards[at]!, harm })),
          join(records, "guard-tries"),
        );
        if (problems.length > 0) return sendBack("guards", tries + 1, problems);
        const aboutOf = (name: string) => brief.areas.find((area) => area.name === name)!.about;
        const found: FoundGuards = {
          schemaVersion: 1,
          of,
          guards: [...read.guards],
          today,
          noticed: Object.fromEntries(output.guards.map(({ name, harm }) => [name, harm.says])),
          open: output.open.map(({ area, reason }) => ({ about: aboutOf(area), reason })),
          cheats: output.cheats,
        };
        keepFoundGuards(records, found);
        log(`Goal ${goal.name}: ${read.guards.length} guards were found and tried.`);
        return { next: "over" };
      });
    },
  };
  const { position } = await start(`guards-${of.slice(0, 12)}`, "guards", nodes, {
    outlasts: true,
  });
  return { reason: position.reason, spentMs: position.spentMs, jobs: position.jobs };
}
