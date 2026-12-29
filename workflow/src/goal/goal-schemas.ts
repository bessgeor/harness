import { z } from "zod";
import { inAreas, isCompared, type SourceGoal } from "./goal-file.js";
import { unsafePath } from "../repair/repair-schemas.js";
import { sentenceId } from "./goal-task.js";

/** A test that shows a task is done. Once the task is accepted, later ones have to keep it. */
export const PlannedTestSchema = z.strictObject({
  /** The test project, as the goal names it. */
  project: z.string(),
  /** Its full name: namespace, class and method. */
  name: z.string(),
});
export type PlannedTest = z.infer<typeof PlannedTestSchema>;

/** The planner's answer: the next task toward the goal, or why it knows none. */
export const GoalPlanSchema = z.strictObject({
  outcome: z.enum(["task", "stuck"]),
  /** Why this is the next task, or why there is none. */
  reason: z.string(),
  /** The task in a few words; it becomes the commit's subject. Empty when stuck. */
  title: z.string(),
  instructions: z.array(z.string()),
  /** The goal's sentences that the task serves, by their names. */
  serves: z.array(z.string()),
  /** What must be true once the task is done, each something that can be checked. */
  acceptance: z.array(z.string()),
  /** The tests that show it, there already or to be written. */
  tests: z.array(PlannedTestSchema),
  /** The files and folders the task may touch. */
  files: z.array(z.string()),
  /** Whether the task only prepares later ones, so that it need not lower the number of uses. */
  preparatory: z.boolean(),
  /** The cases whose screens show the changed code first. */
  cases: z.array(z.string()),
  /** The tasks expected after this one, as an outlook. */
  roadmap: z.array(z.string()),
});
export type GoalPlan = z.infer<typeof GoalPlanSchema> & {
  /** What has to be noticed when it is broken on purpose; only a task of the engine has any. */
  readonly trials?: readonly string[];
};

/** The developer's answer after changing the files of its working folder. */
export const GoalChangeSchema = z.strictObject({
  outcome: z.enum(["changed", "stuck"]),
  /** How the change meets the task and each point of the feedback, or why it cannot be made. */
  reason: z.string(),
  /** The whole change in a few sentences; it becomes the commit's text. */
  summary: z.string(),
});
export type GoalChange = z.infer<typeof GoalChangeSchema>;

export const maximumTitleLength = 72;
export const maximumPlannedTests = 5;

/** A line that a person approved, and that the code contradicts. */
export const WrongLineSchema = z.strictObject({
  /** The line, word for word as it was read. */
  line: z.string().min(1),
  /** What the code does instead, in every case where it does, and where that is written. */
  code: z.string().min(1),
  /** The line as it would be true. */
  instead: z.string().min(1),
});
export type WrongLine = z.infer<typeof WrongLineSchema>;

/** Why work stops at a line that only the person who approved it may change; else null. */
export const wrongLineField = WrongLineSchema.nullable().default(null);

/** What breaks a task on purpose for one of its trials, which the harness makes on a copy. */
export const TrialBreakSchema = z.strictObject({
  /** The number of the trial in the task, 1 for the first. */
  trial: z.number().int(),
  /** Each replaces `old`, which stands once in the file; an empty `old` makes a new file. */
  edits: z.array(z.strictObject({ file: z.string(), old: z.string(), new: z.string() })),
  /** The test project that has to fail, or null when the app's build has to. */
  project: z.string().nullable(),
  /** The tests to run, by full name; none for all tests of the project. */
  tests: z.array(z.string()),
  /** Words of the failure that show it is for this reason. */
  expected: z.string(),
});
export type TrialBreak = z.infer<typeof TrialBreakSchema>;

/** The developer's answer to a task whose tests all run only where it lands. */
export const TaskChangeSchema = GoalChangeSchema.extend({
  /** Tests to run before that, besides those the task names. */
  askedTests: z.array(PlannedTestSchema),
  wrongLine: wrongLineField,
  trials: z.array(TrialBreakSchema).default([]),
});
export type TaskChange = GoalChange & {
  readonly askedTests?: readonly PlannedTest[];
  readonly wrongLine?: WrongLine | null;
  readonly trials?: readonly TrialBreak[];
};

const testName = /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)+(?:\+[A-Za-z_]\w*)*\.[A-Za-z_]\w*$/;

/** A test's name in a JUnit report, without what would end it in a task's file. */
const reportedName = /^[^\s"'`#:](?:[^"'`#:\r\n]*[^\s"'`#:])?$/;

/** The errors of tests that the answer names in `field`. */
export function nameErrors(field: string, tests: readonly PlannedTest[], goal: SourceGoal): string[] {
  const projects = goal.acceptance.tests.map((test) => test.project);
  const errors: string[] = [];
  for (const { project, name } of tests) {
    if (!projects.includes(project))
      errors.push(`${field}: '${project}' is none of ${projects.join(", ")}`);
    if (!isCompared(goal)) {
      if (!reportedName.test(name))
        errors.push(
          `${field}: '${name}' is no name of a test on one line without quotes, # or :`,
        );
    } else if (!testName.test(name))
      errors.push(`${field}: '${name}' is no Namespace.Class.Method`);
  }
  return errors;
}

function testErrors(tests: readonly PlannedTest[], goal: SourceGoal): string[] {
  const errors: string[] = [];
  if (tests.length === 0 && goal.acceptance.tests.length > 0) errors.push("tests is empty");
  if (tests.length > maximumPlannedTests)
    errors.push(`tests has ${tests.length} tests, more than ${maximumPlannedTests}`);
  return [...errors, ...nameErrors("tests", tests, goal)];
}

/** The errors of a task, whoever planned it; `criteria` are the names it may serve. */
export function taskErrors(
  plan: GoalPlan,
  goal: SourceGoal,
  cases: readonly string[],
  criteria: readonly string[],
): string[] {
  const errors: string[] = [];
  const title = plan.title.trim();
  if (title.length === 0 || /[\r\n]/.test(title)) errors.push("title is not one line");
  if (title.length > maximumTitleLength) {
    errors.push(`title has ${title.length} characters, more than ${maximumTitleLength}`);
  }
  if (plan.instructions.every((item) => item.trim().length === 0))
    errors.push("instructions are empty");
  for (const name of plan.serves) {
    if (!criteria.includes(name))
      errors.push(`serves: '${name}' is none of ${criteria.join(", ")}`);
  }
  if (plan.acceptance.every((item) => item.trim().length === 0)) errors.push("acceptance is empty");
  errors.push(...testErrors(plan.tests, goal));
  if (plan.files.length === 0) errors.push("files is empty");
  for (const path of plan.files) {
    const problem = unsafePath(path.replace(/\/$/, ""));
    if (problem !== null) errors.push(`files: '${path}' ${problem}`);
    else if (!inAreas(goal.areas, `${path}/`)) {
      errors.push(`files: '${path}' is outside ${goal.areas.join(", ")}`);
    }
  }
  if (!isCompared(goal)) {
    if (plan.cases.length > 0) errors.push("cases has to be empty: nothing is captured");
    return errors;
  }
  for (const name of plan.cases) {
    if (!cases.includes(name)) errors.push(`cases: there is no case '${name}'`);
  }
  return errors;
}

/** The errors of a plan, given what it was told; empty when it may be used. */
export function validatePlan(
  plan: GoalPlan,
  goal: SourceGoal,
  cases: readonly string[],
  mayPrepare: boolean,
): string[] {
  if (plan.reason.trim().length === 0) return ["reason is empty"];
  if (plan.outcome === "stuck") return [];
  const sentences = goal.statements.map((_, index) => sentenceId(index));
  const errors = plan.serves.length === 0 ? ["serves is empty"] : [];
  errors.push(...taskErrors(plan, goal, cases, sentences));
  if (plan.preparatory && !mayPrepare) {
    errors.push(
      "the last accepted tasks were preparatory, so this one must lower the number of uses",
    );
  }
  return errors;
}

export function validateChange(change: GoalChange): string[] {
  const errors: string[] = [];
  if (change.reason.trim().length === 0) errors.push("reason is empty");
  if (change.outcome === "changed" && change.summary.trim().length === 0)
    errors.push("summary is empty");
  return errors;
}

export const validateTaskChange = (change: TaskChange, goal: SourceGoal): string[] => [
  ...validateChange(change),
  ...nameErrors("askedTests", change.askedTests ?? [], goal),
  ...(change.wrongLine != null && change.outcome !== "stuck"
    ? ["wrongLine: work that a wrong line stops is stuck, not changed"]
    : []),
];
