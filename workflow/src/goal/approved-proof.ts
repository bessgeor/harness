import { join } from "node:path";
import { z } from "zod";
import { ReviewOutputSchema, validateReview } from "../repair/review.js";
import { acceptedCommit } from "../widening/widening-service.js";
import { onCheckout } from "./goal-block-runs.js";
import { isCompared, type SourceGoal } from "./goal-file.js";
import { nameErrors, PlannedTestSchema, type PlannedTest } from "./goal-schemas.js";
import type { GoalDependencies, GoalInput } from "./goal-service.js";
import { sentenceId } from "./goal-task.js";
import { runGoalTests } from "./goal-tests.js";
import type { Shown } from "./intent-schemas.js";

/** What a person approved of a goal of the engine, which the goal's end is held to. */
export type ApprovedGoal = {
  readonly intent: string;
  readonly decisions: string;
  /** How many success criteria the intent has. */
  readonly criteria: number;
  /** How each of them is proven and kept, as the person read it; null in an older request. */
  readonly proof: Shown["proof"] | null;
};

/** An audit's answer about the end of a goal whose success criteria a person approved. */
export const ProofAuditSchema = ReviewOutputSchema.extend({
  /** One for each success criterion of the approved intent. */
  criteria: z.array(
    z.strictObject({
      /** Its name, such as SC1. */
      criterion: z.string(),
      holds: z.boolean(),
      /** The check that shows it and where it lies, or what is missing. */
      shown: z.string(),
      /**
       * What runs that check: the goal's measure, the comparison with the original, the trials
       * that its tasks passed, or tests.
       */
      by: z.enum(["measure", "comparison", "trials", "tests"]),
      /** The tests that show it; the harness runs them. */
      tests: z.array(PlannedTestSchema),
    }),
  ),
});
export type ProofAudit = z.infer<typeof ProofAuditSchema>;

/** The errors of the answer; every criterion needs one, and a check that the harness runs. */
export function validateProofAudit(
  audit: ProofAudit,
  goal: SourceGoal,
  { criteria }: ApprovedGoal,
  trials = 0,
): string[] {
  const errors = validateReview(audit);
  const names = Array.from({ length: criteria }, (_, index) => sentenceId(index));
  for (const name of names) {
    const given = audit.criteria.filter(({ criterion }) => criterion === name).length;
    if (given !== 1) errors.push(`criteria: ${name} is there ${given} times, not once`);
  }
  for (const { criterion, holds, shown, by, tests } of audit.criteria) {
    if (!names.includes(criterion))
      errors.push(`criteria: '${criterion}' is none of ${names.join(", ")}`);
    if (shown.trim().length === 0) errors.push(`${criterion}: shown is empty`);
    if (holds && by === "tests" && tests.length === 0)
      errors.push(`${criterion}: no test is named`);
    if (holds && by === "trials" && trials === 0) errors.push(`${criterion}: there was no trial`);
    if (holds && by === "comparison" && !isCompared(goal))
      errors.push(`${criterion}: nothing is compared here`);
    errors.push(...nameErrors(criterion, tests, goal));
  }
  const open = audit.criteria.filter(({ holds }) => !holds).map(({ criterion }) => criterion);
  if (audit.verdict === "approve" && open.length > 0)
    errors.push(`the verdict is approve, but ${open.join(", ")} does not hold`);
  return errors;
}

/** Runs the tests that show the criteria on the accepted source; returns what is wrong with them. */
export async function unprovenTests(
  dependencies: Pick<GoalDependencies, "host" | "worktrees">,
  input: GoalInput,
  audit: ProofAudit,
  folder: string,
): Promise<string[]> {
  const { host, worktrees } = dependencies;
  const required: PlannedTest[] = audit.criteria.flatMap(({ tests }) => tests);
  if (required.length === 0) return [];
  const commit = acceptedCommit(input.accepted);
  const { tests } = input.goal.goal.acceptance;
  return onCheckout(worktrees, folder, commit, async (source) => {
    for (const desktop of [false, true]) {
      const isNamed = tests.some(
        (item) =>
          item.desktop === desktop && required.some((test) => test.project === item.project),
      );
      if (!isNamed) continue;
      const isRemote =
        desktop && (await host.place(commit, input.options, input.signal)) === "remote";
      const tested = await runGoalTests(dependencies, input, {
        label: `goal ${desktop ? "window tests" : "tests"} proof`,
        source,
        folder: join(folder, "tests"),
        desktop,
        before: {},
        required,
        onlyRequired: true,
        ...(isRemote ? { remoteCommit: commit } : {}),
      });
      if ("failed" in tested) return [tested.failed.text];
    }
    return [];
  });
}
