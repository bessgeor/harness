import { isCompared, type SourceGoal } from "./goal-file.js";
import type { GoalPlan, PlannedTest } from "./goal-schemas.js";

/** The name a goal's sentence has in its tasks, as GSD Path calls a success criterion. */
export const sentenceId = (index: number) => `SC${index + 1}`;

/** A plan with what one written before the task format has not. */
export function wholePlan(plan: GoalPlan): GoalPlan {
  return { ...{ serves: [], acceptance: [], tests: [] }, ...plan };
}

/** One line of text, which can neither start a section nor end the front matter. */
const line = (text: string) => text.trim().replace(/\s+/g, " ");
const items = (texts: readonly string[]) => texts.map(line).filter((text) => text.length > 0);

/** The tests with these full names, as `dotnet test --filter` takes them. */
export const testFilter = (names: readonly string[]): string =>
  names.map((name) => `FullyQualifiedName=${name}`).join("|");

/** The one command that shows a task is done: it runs the tests its plan names. */
export function verifyCommand(tests: readonly PlannedTest[], isDotnet = true): string {
  const projects = [...new Set(tests.map((test) => test.project))];
  // The project's own command runs all its tests, and the harness looks for these in its report.
  if (!isDotnet)
    return tests.map(({ project, name }) => `# ${project}: ${line(name)}`).join("\n");
  return projects
    .map((project) => {
      const names = tests.filter((test) => test.project === project).map((test) => test.name);
      return `dotnet test ${project} -c Release --filter "${testFilter(names)}"`;
    })
    .join(" && ");
}

/**
 * The planner's task as a task file of GSD Path 1.7.1, with two fields of our own: `cases` and
 * `preparatory`. Its checker accepts it: `ci/task-format.mjs` runs that on every change. One
 * task is planned at a time, so none shares an interface with another.
 */
export function taskFile(goal: SourceGoal, number: number, given: GoalPlan): string {
  const plan = wholePlan(given);
  const id = `T${String(number).padStart(3, "0")}`;
  const title = line(plan.title).replaceAll('"', "'");
  const command = verifyCommand(plan.tests, isCompared(goal));
  return [
    "---",
    `id: ${id}`,
    `title: "${title}"`,
    "wave: 1",
    "deps: []",
    "status: pending",
    "agent: null",
    "base: null",
    "worktree: null",
    "task_branch: null",
    "files:",
    ...plan.files.map((path) => `  - ${path}`),
    "cases:",
    ...plan.cases.map((name) => `  - ${name}`),
    `preparatory: ${plan.preparatory}`,
    "---",
    "",
    `# ${id}: ${title}`,
    "",
    "## Context",
    "",
    `Toward the goal "${line(goal.title)}". ${line(plan.reason)}`,
    "",
    "## Approach",
    "",
    ...items(plan.instructions).map((text) => `- ${text}`),
    "",
    "## Interface contract",
    "",
    "- None",
    "",
    "## Intent coverage",
    "",
    ...(plan.serves.length === 0 ? ["None"] : plan.serves).map((name) => `- ${name}`),
    "",
    "## Acceptance criteria",
    "",
    ...items(plan.acceptance).map((text, index) => `${index + 1}. ${text}`),
    "",
    "## Verify",
    "",
    "```bash",
    ...(command.length === 0 ? [] : [command]),
    "```",
    "",
    "Heavy: no",
    "",
    "## Log",
    "",
    "- Created by the planner",
    "",
  ].join("\n");
}
