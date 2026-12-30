import { adapter, hasOriginal } from "../adapter.js";

/** The kinds of change the harness commits, as Conventional Commits names them. */
export type CommitType = "feat" | "fix" | "refactor" | "test" | "chore" | "ci";

/**
 * The model of each step of a change: absent when no model took the step, null when its record names
 * none. Several models of one step are separated by ", ".
 */
export type ChangeModels = {
  readonly design?: string | null;
  readonly develop?: string | null;
  readonly review?: string | null;
};

type StepModel = { readonly step: string; readonly model: string | null };

/** GitHub refuses a longer title. */
const longestTitle = 256;

/** A model as a commit names it: `claude-opus-5-6` is `opus-5.6`. */
export function shortModel(model: string): string {
  return model
    .replace(/\[[^\]]*\]$/, "")
    .replace(/^claude-/, "")
    .replace(/-\d{8}$/, "")
    .replace(/-(\d+)-(\d+)$/, "-$1.$2");
}

const named = (model: string | null | undefined) =>
  model === undefined ? "none" : (model?.split(", ").map(shortModel).join("+") ?? "unknown");

/**
 * The models of a pull request's table "Who did what": the first step designed the change unless it
 * wrote it, and of several reviews the last one, which approved it, counts.
 */
export function modelsOfSteps(steps: readonly StepModel[]): ChangeModels {
  const wrote = steps.findIndex(({ step }) => step.startsWith("Wrote"));
  const review = steps.filter(({ step }) => step.startsWith("Reviewed")).at(-1);
  return {
    ...(wrote > 0 ? { design: steps[0]!.model } : {}),
    ...(wrote < 0 ? {} : { develop: steps[wrote]!.model }),
    ...(review === undefined ? {} : { review: review.model }),
  };
}

/**
 * The subject of a commit the harness makes, and the title of its pull request:
 * `type(scope): harness <design>><develop>><review>: message`. Null models: the program made the
 * change by itself, and the subject names none.
 */
export function commitSubject(
  type: CommitType,
  scope: string,
  models: ChangeModels | null,
  message: string,
): string {
  const by =
    models === null ? "" : ` ${[models.design, models.develop, models.review].map(named).join(">")}`;
  const subject = `${type}(${scope}): harness${by}: ${message.trim().replace(/\s+/g, " ")}`;
  return subject.length <= longestTitle ? subject : `${subject.slice(0, longestTitle - 1)}…`;
}

/** A step toward a goal keeps an app with an original as it was; without one it may add anything. */
export const goalStepType = (): CommitType => (hasOriginal(adapter) ? "refactor" : "feat");
