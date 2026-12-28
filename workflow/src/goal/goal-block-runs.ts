import { existsSync } from "node:fs";
import { join } from "node:path";
import type { BlockFinding } from "../blocks/envelope.js";
import { goalPrograms, type GoalPlace } from "../blocks/goal-blocks.js";
import { runBlock, type BlockWork } from "../blocks/run-block.js";
import { acceptedCommit } from "../widening/widening-service.js";
import type { GoalDependencies, GoalInput } from "./goal-service.js";
import type { GoalFeedback, GoalStep } from "./goal-state.js";

type Dependencies = Pick<GoalDependencies, "blocks" | "log" | "repositoryRoot" | "worktrees">;

/** The first folder of this name that no earlier run of a block has. */
function freshFolder(parent: string, name: string): string {
  for (let run = 1; ; run++) {
    const folder = join(parent, `${name}-${run}`);
    if (!existsSync(folder)) return folder;
  }
}

const lineOf = ({ says, file, line }: BlockFinding) =>
  file === undefined ? says : `${file}${line === undefined ? "" : `:${line}`}: ${says}`;

/** What a block that did not pass found, and the folder of its proof when it left any. */
type Failed = {
  readonly name: string;
  readonly findings: readonly string[];
  readonly proof: string | null;
};

type Judged = Pick<BlockWork, "task" | "input"> & {
  readonly place: Exclude<GoalPlace, "build-task">;
  readonly commit: string;
  /** Where the runs of its blocks are kept. */
  readonly runs: string;
};

/**
 * Runs each block that the goal names for the place, also after one that failed, and returns those
 * that did not pass. They work on a checkout of their own, so nothing they leave there gets into
 * what is tested, compared and accepted.
 */
async function runBlocks(
  { blocks, log, repositoryRoot, worktrees }: Dependencies,
  { goal: { goal }, signal }: GoalInput,
  { commit, runs, ...work }: Judged,
): Promise<Failed[]> {
  const programs = goalPrograms(goal, blocks)[work.place];
  if (programs.length === 0) return [];
  const source = join(runs, "source");
  const failed: Failed[] = [];
  // A run that was killed left it behind.
  worktrees.remove(source);
  try {
    worktrees.addDetached(source, commit);
    for (const block of programs) {
      const folder = freshFolder(runs, `${work.place}-${block.name}`);
      const asked: BlockWork = {
        ...work,
        folders: { project: repositoryRoot, work: source },
        goal: { name: goal.name, sentences: goal.statements.map(({ says }) => says) },
      };
      const answer = await runBlock(block, asked, folder, signal === undefined ? {} : { signal });
      log(`Goal ${goal.name}: the block '${block.name}' for ${work.place} ${answer.outcome}.`);
      if (answer.outcome === "passed") continue;
      const proof = answer.proof.length === 0 ? null : join(folder, "proof");
      failed.push({ name: block.name, findings: answer.findings.map(lineOf), proof });
    }
  } finally {
    worktrees.remove(source);
  }
  return failed;
}

/** What the blocks for a step's change found, for its developer; null when all passed. */
export async function stepBlocks(
  dependencies: Dependencies,
  input: GoalInput,
  step: GoalStep,
  place: "check-task" | "close-wave",
): Promise<GoalFeedback | null> {
  const commit = step.tip!;
  const changes = dependencies.worktrees.changes(step.start, commit);
  const failed = await runBlocks(dependencies, input, {
    place,
    commit,
    task: { id: step.id, title: step.plan!.title },
    input: {
      build: join(step.folder, "build", "bin"),
      changedFiles: changes.map(({ path }) => path),
    },
    // Beside the step's folder, which the next check empties.
    runs: `${step.folder}-blocks`,
  });
  if (failed.length === 0) return null;
  const texts = failed.map(({ name, findings }) => [`${name}:`, ...findings].join("\n"));
  return {
    source: "block",
    text: texts.join("\n\n").slice(0, 8000),
    folders: failed.flatMap(({ proof }) => proof ?? []),
  };
}

/** What the blocks for the goal's end found in the accepted source; empty when all passed. */
export async function finishBlocks(
  dependencies: Dependencies,
  input: GoalInput,
  folder: string,
): Promise<string[]> {
  const failed = await runBlocks(dependencies, input, {
    place: "finish",
    commit: acceptedCommit(input.accepted),
    input: { build: join(input.accepted.build!, "bin") },
    runs: join(folder, "finish-blocks"),
  });
  return failed.flatMap(({ name, findings }) => findings.map((found) => `${name}: ${found}`));
}
