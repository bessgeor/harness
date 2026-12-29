import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { SourceGoal } from "../goal/goal-file.js";
import { taskErrors } from "../goal/goal-schemas.js";
import { sentenceId } from "../goal/goal-task.js";
import { maximumSliceTasks } from "../goal/slice-prompts.js";
import { maximumTrials } from "../goal/trials.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";
import { readTask, type EngineTask, readTasks, reviewDepth, successCriteria } from "./engine-files.js";
import { readRecords, writeRecord, type EngineRecords } from "./engine-records.js";
import { engineRecords, taskCheck, wholeCheck } from "./proofs.js";

export const planFile = `${engineRecords}/plan/PLAN.md`;
const taskPath = new RegExp(`^${engineRecords}/tasks/T\\d{3}-[\\w.-]+\\.md$`);
/** Whether the planner writes the file; everything else in the records has another author. */
export const isPlanned = (path: string) => path === planFile || taskPath.test(path);

/** The harness's own checks in the place of the planner's: a plan cannot leave one out. */
function withChecks(path: string, text: string): string {
  if (path === planFile)
    return text.replace(/^Project verify:.*$/m, () => `Project verify: \`${wholeCheck}\``);
  const check = taskCheck(readTask(path, text).files);
  const block = /(^## Verify[ \t]*\r?\n[\s\S]*?```\w*[ \t]*\r?\n)[\s\S]*?(```)/m;
  if (!block.test(text)) throw new Error(`${path} has no command under Verify.`);
  return text.replace(block, (_, before: string, after: string) => `${before}${check}\n${after}`);
}

/**
 * Puts a planner's plan and tasks into the project in the place of those that lie there, with the
 * harness's checks. Nothing else that the planner changed is taken. Returns what cannot be read.
 */
export function takePlan(project: string, planned: EngineRecords): string[] {
  for (const path of Object.keys(readRecords(project)))
    if (isPlanned(path)) rmSync(join(project, path));
  const problems: string[] = [];
  for (const [path, text] of Object.entries(planned)) {
    if (!isPlanned(path)) continue;
    let taken = text;
    try {
      taken = withChecks(path, text);
    } catch (error) {
      problems.push(`${path}: ${(error as Error).message}`);
    }
    writeRecord(project, path, taken);
  }
  if (planned[planFile] === undefined) problems.push(`${planFile} is missing`);
  if (!Object.keys(planned).some((path) => taskPath.test(path)))
    problems.push(`there is no task file ${engineRecords}/tasks/T###-slug.md`);
  return problems;
}

/** The plan and the tasks as they were approved, kept in `file` before a build changes them. */
export function keptOnce(file: string, project: string): EngineRecords {
  if (!existsSync(file)) {
    const planned = Object.entries(readRecords(project)).filter(([path]) => isPlanned(path));
    writeDocument(file, Object.fromEntries(planned));
  }
  return readDocument(file, z.record(z.string(), z.string()));
}

/** What only the engine's own developers have: a log to write into, and the engine's records. */
const forbidden =
  /\bLog (?:says|holds|states|names|shows)\b|\b(?:in|into|to) (?:the |its )?Log\b(?!\.\w)|\.project\//;

/** What is wrong with the trials of a task, and with what it asks of a developer who runs nothing. */
function doableErrors({ plan, interface: contract }: EngineTask): string[] {
  const { trials = [], acceptance, instructions } = plan;
  const asked = [...instructions, ...acceptance, ...contract].filter((text) => forbidden.test(text));
  return [
    ...asked.map(
      (text) =>
        `it asks for a run or a note that its developer cannot make: "${text.slice(0, 300)}" ` +
        "Say what the code has to be, and name what has to fail under trials",
    ),
    ...(trials.length > maximumTrials
      ? [`it has ${trials.length} trials, more than ${maximumTrials}`]
      : []),
  ];
}

/**
 * What the harness demands of a slice besides GSD Path's own check, for tasks it can read. With no
 * use `left` there is none to lower, and the slice is about what the goal's audit found.
 */
export function sliceErrors(
  project: string,
  goal: SourceGoal,
  cases: readonly string[],
  left: number,
): string[] {
  const tasks = readTasks(project);
  const criteria = successCriteria(project).map((_, index) => sentenceId(index));
  const errors = tasks.flatMap((task) =>
    [...taskErrors(task.plan, goal, cases, criteria), ...doableErrors(task)].map(
      (error) => `${task.id}: ${error}`,
    ),
  );
  if (tasks.length > maximumSliceTasks)
    errors.push(`the slice has ${tasks.length} tasks, more than ${maximumSliceTasks}`);
  if (left > 0 && tasks.every(({ plan }) => plan.preparatory))
    errors.push("every task is preparatory, so the slice lowers no use");
  for (const wave of new Set(tasks.map((task) => task.wave))) {
    const depth = reviewDepth(project, wave);
    if (depth !== "full" && depth !== "verify-only")
      errors.push(`wave ${wave}: its review depth is ${depth}, not full or verify-only`);
  }
  return errors;
}
