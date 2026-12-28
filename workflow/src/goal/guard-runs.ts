import { join } from "node:path";
import type { BaseStore } from "@langchain/langgraph-checkpoint";
import { z } from "zod";
import { guardBlocks } from "../blocks/goal-blocks.js";
import { freshFolder, runBlock } from "../blocks/run-block.js";
import { SetupError } from "../host/setup-error.js";
import { sha256Text } from "../steps/fingerprint.js";
import { acceptedCommit } from "../widening/widening-service.js";
import { onCheckout, type BlockDependencies } from "./goal-block-runs.js";
import type { GoalInput } from "./goal-service.js";
import type { GoalFeedback, GoalStep } from "./goal-state.js";
import { countGuards, countKey, isWorse, type CountGuard } from "./guards.js";

/** The number of each guard that counts, as it was before the first change toward the goal. */
export type GuardStarts = Readonly<Record<string, number>>;

export type Counted = {
  readonly guard: CountGuard;
  /** Null when the block could not count it. */
  readonly now: number | null;
  readonly findings: readonly string[];
  readonly proof: string | null;
};

type CountedSource = {
  readonly commit: string;
  readonly app: string;
  /** Where the runs of the blocks are kept. */
  readonly runs: string;
};

/** The number that lies at `path` in what a block put out; of a list, how long it is. */
function numberAt(output: unknown, path: string): number | null {
  let found = output;
  for (const name of path.split(".")) {
    if (typeof found !== "object" || found === null || !Object.hasOwn(found, name)) return null;
    found = (found as Record<string, unknown>)[name];
  }
  if (Array.isArray(found)) return found.length;
  return typeof found === "number" ? found : null;
}

/** Has the blocks count on a checkout of the source that nothing else uses. */
export async function countNow(
  dependencies: BlockDependencies,
  { goal: { goal }, signal }: GoalInput,
  guards: readonly CountGuard[],
  { commit, app, runs }: CountedSource,
): Promise<Counted[]> {
  if (guards.length === 0) return [];
  const { blocks, log, repositoryRoot, worktrees } = dependencies;
  const programs = guardBlocks(goal, blocks);
  return onCheckout(worktrees, runs, commit, async (source) => {
    const counted: Counted[] = [];
    for (const guard of guards) {
      const { block, measure, number } = guard.check;
      const folder = freshFolder(runs, guard.name);
      const answer = await runBlock(
        programs.get(block)!,
        {
          place: "measure",
          folders: { project: repositoryRoot, work: source },
          goal: { name: goal.name, sentences: goal.statements.map(({ says }) => says) },
          input: { app, ...(measure === undefined ? {} : { measure }) },
        },
        folder,
        signal === undefined ? {} : { signal },
      );
      const now = numberAt(answer.output, number);
      if (now === null && answer.outcome === "passed")
        throw new SetupError(`The block '${block}' put out no number at ${number}.`);
      log(`Goal ${goal.name}: the guard ${guard.name} is at ${now ?? "no number"}.`);
      const proof = answer.proof.length === 0 ? null : join(folder, "proof");
      counted.push({ guard, now, findings: answer.findings.map(({ says }) => says), proof });
    }
    return counted;
  });
}

const StartSchema = z.strictObject({ value: z.number(), commit: z.string() });
const namespace = (goal: string) => ["goal-guard", goal];

/** Those that got worse than at the start, or can't be counted, each with why. */
function harmed(counted: readonly Counted[], starts: GuardStarts) {
  return counted.flatMap(({ guard, now, findings, proof }) => {
    const { name, about, check } = guard;
    const start = starts[name];
    if (now !== null) {
      if (start === undefined) throw new Error(`Nobody counted the guard ${name} at the start.`);
      if (!isWorse(now, start, check)) return [];
    }
    const before = start === undefined ? "" : `it was ${start} at the goal's start, and `;
    const became =
      now === null ? "it cannot be counted now" : `it is ${now} now; ${check.better} is better`;
    const text = [`${name}, ${about}: ${before}${became}`, ...findings.map((says) => `- ${says}`)];
    return [{ text: text.join("\n"), proof }];
  });
}

/**
 * Counts every guard on the accepted source, and says what is worse than at the goal's start. Those
 * first numbers are taken once, before the first change toward the goal, and kept over all threads,
 * so a loss can't become the new start.
 */
export async function guardsNow(
  dependencies: BlockDependencies,
  input: GoalInput,
  store: BaseStore,
  folder: string,
): Promise<{ readonly starts: GuardStarts; readonly harm: readonly string[] }> {
  const { goal } = input.goal;
  const commit = acceptedCommit(input.accepted);
  const source = { commit, app: join(input.accepted.build!, "bin"), runs: join(folder, "guards") };
  const counted = await countNow(dependencies, input, countGuards(goal.guards), source);
  const starts: Record<string, number> = {};
  for (const { guard, now } of counted) {
    const key = sha256Text(countKey(guard));
    const kept = await store.get(namespace(goal.name), key);
    if (kept != null) starts[guard.name] = StartSchema.parse(kept.value).value;
    else if (now !== null) {
      await store.put(namespace(goal.name), key, { value: now, commit });
      starts[guard.name] = now;
    }
  }
  return { starts, harm: harmed(counted, starts).map(({ text }) => text) };
}

/** What a step's change made worse, for its developer; null when it harmed nothing. */
export async function harmDone(
  dependencies: BlockDependencies,
  input: GoalInput,
  step: GoalStep,
  taken: "task" | "wave",
): Promise<GoalFeedback | null> {
  const due = countGuards(input.goal.goal.guards).filter((guard) => guard.taken === taken);
  const counted = await countNow(dependencies, input, due, {
    commit: step.tip!,
    app: join(step.folder, "build", "bin"),
    // Beside the step's folder, which the next check empties.
    runs: `${step.folder}-guards`,
  });
  const worse = harmed(counted, input.goal.guardStarts ?? {});
  if (worse.length === 0) return null;
  const text = [
    "The change makes worse what the goal protects.",
    ...worse.map((item) => item.text),
  ];
  return {
    source: "guard",
    text: text.join("\n\n").slice(0, 8000),
    folders: worse.flatMap(({ proof }) => proof ?? []),
  };
}
