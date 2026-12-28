import type { EvalRecord } from "../evals/eval-record.js";

/**
 * How often a problem shows in one run or task, counted from what its jobs answered and what was
 * recorded of them; null when they cannot tell. `earlier` are the jobs of the whole harness that
 * began before it, the oldest first.
 */
export type Count = (
  jobs: readonly EvalRecord[],
  earlier: readonly EvalRecord[],
) => number | null;

/**
 * The problems that findings of retros name and no number of a retro's table shows, each under the
 * name the finding gives it. The change that removes a problem brings the count of it, so that the
 * program can say how it was before and how it is since.
 */
export const counts: Readonly<Record<string, Count>> = {};
