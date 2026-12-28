import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { BaseStore } from "@langchain/langgraph-checkpoint";
import type { ProgramBlock } from "../blocks/block-lists.js";
import { onCheckout } from "../goal/goal-block-runs.js";
import type { SourceGoal } from "../goal/goal-file.js";
import { goalHistory, type GoalHistoryEntry } from "../goal/goal-history.js";
import type { GoalDependencies, GoalInput } from "../goal/goal-service.js";
import { runGoalTests } from "../goal/goal-tests.js";
import {
  blockFile,
  GuardAnswerSchema,
  readGuards,
  type GuardArea,
  type GuardBrief,
} from "../goal/guard-prompts.js";
import { countNow } from "../goal/guard-runs.js";
import { countGuards, guardTests, type Guard } from "../goal/guards.js";
import { sha256Text } from "../steps/fingerprint.js";
import { acceptedCommit } from "../widening/widening-service.js";
import { foundGuards, keepFoundGuards, type FoundGuards } from "./found-guards.js";
import { decided } from "./goal-approval.js";
import { phaseGraph, type PhaseDependencies, type PhaseWork } from "./phase-graph.js";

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
  `The comparison with the released app, in screens and saved characters: ${goal.acceptance.comparison}`,
  `Every test of ${goal.acceptance.tests.map(({ project }) => project).join(", ")} still runs and passes.`,
  ...met
    .filter(({ name }) => name !== goal.name)
    .map(({ name, title }) => `The earlier goal ${name}: ${title}`),
];

/** What the guards say of the accepted source: today's numbers, and which can protect nothing. */
async function tryGuards(
  dependencies: GuardDependencies,
  { thread, records }: GuardInput,
  goal: SourceGoal,
  guards: readonly Guard[],
) {
  const { host, worktrees } = dependencies;
  const input: GoalInput = { ...thread, goal: { ...thread.goal, goal } };
  const commit = acceptedCommit(thread.accepted);
  const runs = join(records, "guard-tries");
  const source = { commit, app: join(thread.accepted.build!, "bin"), runs };
  const problems: string[] = [];
  const today: Record<string, number> = {};
  const counts = countGuards(guards);
  const first = await countNow(dependencies, input, counts, source);
  const second = await countNow(dependencies, input, counts, source);
  first.forEach(({ guard: { name }, now, findings }, at) => {
    const again = second[at]!.now;
    if (now === null) problems.push(`${name} cannot be counted: ${findings.join("; ")}`);
    else if (now !== again)
      problems.push(`${name} was ${now} and then ${again} on the same source, so it varies`);
    else today[name] = now;
  });
  const required = guardTests(guards);
  if (required.length > 0) {
    const tested = await onCheckout(worktrees, runs, commit, (folder) =>
      runGoalTests({ host, worktrees }, input, {
        label: "goal guards",
        source: folder,
        folder: join(runs, "tests"),
        desktop: false,
        before: {},
        required,
        onlyRequired: true,
      }),
    );
    if ("failed" in tested) problems.push(tested.failed.text);
  }
  return { problems, today };
}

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
 * tries every guard on the accepted source. It is done again when the goal, the intent or the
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
  const { position } = await start(`guards-${of.slice(0, 12)}`, "guards", {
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
          input,
          { ...goal, guards: [...(goal.guards ?? []), ...read.guards] },
          read.guards,
        );
        if (problems.length > 0) return sendBack("guards", tries + 1, problems);
        const aboutOf = (name: string) => brief.areas.find((area) => area.name === name)!.about;
        const found: FoundGuards = {
          schemaVersion: 1,
          of,
          guards: [...read.guards],
          today,
          open: output.open.map(({ area, reason }) => ({ about: aboutOf(area), reason })),
          cheats: output.cheats,
        };
        keepFoundGuards(records, found);
        log(`Goal ${goal.name}: ${read.guards.length} guards were found and tried.`);
        return { next: "over" };
      });
    },
  });
  return { reason: position.reason, spentMs: position.spentMs, jobs: position.jobs };
}
