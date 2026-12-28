import { z } from "zod";
import { isModelMeasure, type SourceGoal } from "./goal-file.js";

/** The report of `Parity.ModelClosure`. */
export const ClosureReportSchema = z.object({
  schemaVersion: z.literal(1),
  root: z.string(),
  targetFramework: z.string(),
  assemblies: z.array(z.string()),
  types: z.array(z.string()),
  findings: z.array(
    z.object({
      type: z.string(),
      member: z.string(),
      kind: z.enum([
        "reference",
        "literal",
        "unresolved",
        "late-bound",
        "untyped",
        "interface",
      ]),
      target: z.string(),
    }),
  ),
  implementers: z.array(
    z.object({
      assembly: z.string(),
      type: z.string(),
      implements: z.string(),
      findings: z.number().int(),
    }),
  ),
});
export type ClosureReport = z.infer<typeof ClosureReportSchema>;

/** The report of any other block for `measure`: each use that is left, and what it lies in. */
export const UsesReportSchema = z.strictObject({
  schemaVersion: z.literal(1),
  uses: z.array(z.strictObject({ in: z.string().min(1), says: z.string().min(1) })),
});
export type UsesReport = z.infer<typeof UsesReportSchema>;

export type MeasureReport = ClosureReport | UsesReport;

/** How far a built source is from the goal, as its measure shows. */
export type ModelAssessment = {
  readonly commit: string;
  /** Whether a block other than the check of a compiled library measured it; its places are types. */
  readonly isPlain?: true;
  /** Forbidden uses in the types the root depends on. */
  readonly uses: number;
  readonly types: number;
  readonly targetFramework: string;
  /** Whether the target framework is the goal's. */
  readonly onTarget: boolean;
  /** The types with uses, the most first. */
  readonly byType: readonly { readonly type: string; readonly uses: number }[];
  /**
   * Types outside the model that use a forbidden namespace behind an interface or base type of
   * it.
   */
  readonly implementers: readonly string[];
  /** The whole report. */
  readonly report: string;
};

/** How often each name is there, the most first. */
function counted(names: readonly string[]): ModelAssessment["byType"] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([type, uses]) => ({ type, uses }))
    .sort((left, right) => right.uses - left.uses || (left.type < right.type ? -1 : 1));
}

export function assessReport(
  goal: SourceGoal,
  commit: string,
  report: MeasureReport,
  path: string,
): ModelAssessment {
  const { measure } = goal;
  if ("uses" in report) {
    if (isModelMeasure(measure)) throw new Error(`${goal.name} is measured on its library.`);
    const byType = counted(report.uses.map((use) => use.in));
    return {
      commit, isPlain: true, uses: report.uses.length, types: byType.length, targetFramework: "",
      onTarget: true, byType, implementers: [], report: path,
    };
  }
  if (!isModelMeasure(measure)) throw new Error(`${goal.name} is not measured on a library.`);
  return {
    commit,
    uses: report.findings.length,
    types: report.types.length,
    targetFramework: report.targetFramework,
    onTarget: report.targetFramework.startsWith(measure.targetFramework),
    byType: counted(report.findings.map(({ type }) => type)),
    implementers: report.implementers.map((item) => `${item.type} (${item.implements})`),
    report: path,
  };
}

/**
 * What is left until the compiled code meets the goal: the uses, and one more for another
 * framework.
 */
export function remaining(assessment: ModelAssessment): number {
  return assessment.uses + (assessment.onTarget ? 0 : 1);
}

export function describeAssessment(assessment: ModelAssessment): string {
  if (assessment.isPlain) return `${assessment.uses} uses left in ${assessment.types} places`;
  return (
    `${assessment.uses} forbidden uses in ${assessment.byType.length} of ${assessment.types} ` +
    "types, " +
    `${assessment.targetFramework.length === 0 ? "no target framework" : assessment.targetFramework}`
  );
}

/** Why a change does not count as progress, or null when it does. */
export function noProgress(
  before: ModelAssessment,
  after: ModelAssessment,
  preparatory: boolean,
): string | null {
  if (before.onTarget && !after.onTarget) {
    return (
      `the library now targets ${after.targetFramework}, but it had reached the goal's ` +
      "framework"
    );
  }
  if (after.isPlain && after.uses > before.uses)
    return `the measure counts ${after.uses} uses, more than the ${before.uses} before`;
  if (after.uses > before.uses) {
    return `the model has ${after.uses} forbidden uses, more than the ${before.uses} before`;
  }
  if (preparatory || remaining(before) === 0 || remaining(after) < remaining(before)) return null;
  if (after.isPlain)
    return `the measure still counts ${after.uses} uses, as before, and the task is not preparatory`;
  return (
    `the model still has ${after.uses} forbidden uses, as before, and the task is not ` +
    "preparatory"
  );
}
