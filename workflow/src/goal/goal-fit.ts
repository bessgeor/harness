import { hasOriginal, type Adapter } from "../adapter.js";
import { SetupError } from "../host/setup-error.js";
import { isCompared, type GoalFile } from "./goal-file.js";

/** What of a goal does not fit its project; null when a thread can work toward it. */
function misfit(goal: GoalFile, project: Adapter): string | null {
  if (hasOriginal(project)) {
    if (goal.step === "discover" || isCompared(goal)) return null;
    return "acceptance.comparison is missing, and the project has an original to compare with";
  }
  if (goal.step === "discover")
    return "it covers an original app, and the project declares none";
  const { acceptance, blocks, statements } = goal;
  if (isCompared(goal) || statements.some(({ proof }) => proof === "comparison"))
    return "it is compared with an original app, and the project declares none";
  const known = Object.keys(project.commands!.tests);
  for (const { project: name, desktop } of acceptance.tests) {
    if (!known.includes(name))
      return `'${name}' is none of the project's test commands: ${known.join(", ") || "none"}`;
    if (desktop) return `'${name}' asks for a desktop, which only an app with an original has`;
  }
  // The measure says that a step brought the goal closer, not that nothing broke.
  const judges = [...(blocks?.["check-task"] ?? []), ...(blocks?.["close-wave"] ?? [])];
  const own = judges.filter((name) => name !== "step-checks" && name !== "whole-checks");
  if (acceptance.tests.length === 0 && own.length === 0)
    return "neither a test nor a block of its own would notice what a step breaks";
  return null;
}

/** Refuses a goal that asks for what its project has not, or leaves out what would judge it. */
export function requireFit(goal: GoalFile, project: Adapter): void {
  const problem = misfit(goal, project);
  if (problem !== null)
    throw new SetupError(`The goal ${goal.name} does not fit its project: ${problem}.`);
}
