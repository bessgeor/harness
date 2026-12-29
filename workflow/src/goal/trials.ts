import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import { unsafePath } from "../repair/repair-schemas.js";
import { onCheckout } from "./goal-block-runs.js";
import { inAreas, type SourceGoal } from "./goal-file.js";
import { buildErrors } from "./goal-host.js";
import { nameErrors, type GoalPlan, type TrialBreak } from "./goal-schemas.js";
import type { GoalDependencies, GoalInput } from "./goal-service.js";
import type { GoalStep } from "./goal-state.js";
import { testFilter } from "./goal-task.js";

/** The most trials of one task: each costs a build. */
export const maximumTrials = 8;

/** A trial that was noticed, for the reviewer and for the goal's end. */
export const TriedSchema = z.strictObject({
  /** What had to be noticed, in the plan's words. */
  says: z.string(),
  /** The files that were broken for it. */
  files: z.array(z.string()),
  /** What failed: a test project, or the app's build. */
  by: z.string(),
  /** The part of its output that shows why. */
  shown: z.string(),
});
export type Tried = z.infer<typeof TriedSchema>;

export type Edit = TrialBreak["edits"][number];

/** Makes the edits in a checkout; returns why one of them cannot be made. */
export function editProblem(source: string, edits: readonly Edit[]): string | null {
  for (const { file, old, new: text } of edits) {
    const path = join(source, file);
    if (old === "") {
      if (existsSync(path)) return `${file} is there already, so it needs the text to replace`;
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
      continue;
    }
    if (!existsSync(path)) return `there is no ${file}`;
    // Some sources of an old app are not UTF-8.
    const bytes = readFileSync(path);
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf16le" : "utf8";
    const before = bytes.toString(encoding);
    // A model writes the line ends of its own answer.
    const ends = before.includes("\r\n") ? "\r\n" : "\n";
    const as = (part: string) => part.replaceAll("\r\n", "\n").replaceAll("\n", ends);
    const parts = before.split(as(old));
    if (parts.length !== 2)
      return `the text to replace is ${parts.length - 1} times in ${file}, not once`;
    writeFileSync(path, parts.join(as(text)), encoding);
  }
  return null;
}

/** What is wrong with the breaks that a developer gives for the trials of the task. */
export function breakErrors(
  breaks: readonly TrialBreak[],
  { trials = [] }: GoalPlan,
  goal: SourceGoal,
): string[] {
  const errors: string[] = [];
  trials.forEach((_, index) => {
    const given = breaks.filter(({ trial }) => trial === index + 1).length;
    if (given !== 1) errors.push(`trials: trial ${index + 1} is there ${given} times, not once`);
  });
  for (const { trial, edits, project, tests, expected } of breaks) {
    const field = `trial ${trial}`;
    if (trial < 1 || trial > trials.length) errors.push(`${field}: the task has no such trial`);
    if (edits.length === 0) errors.push(`${field}: it has no edits`);
    for (const { file } of edits) {
      const problem = unsafePath(file);
      if (problem !== null) errors.push(`${field}: '${file}' ${problem}`);
      else if (!inAreas(goal.areas, file))
        errors.push(`${field}: '${file}' is outside ${goal.areas.join(", ")}`);
    }
    if (expected.trim().length < 4) errors.push(`${field}: expected says too little`);
    if (project === null) {
      if (tests.length > 0) errors.push(`${field}: tests need their project`);
      continue;
    }
    const named = goal.acceptance.tests.find((item) => item.project === project);
    if (named === undefined) errors.push(`${field}: '${project}' is no test project of the goal`);
    else if (named.desktop) errors.push(`${field}: ${project} opens windows, so no trial runs it`);
    else
      errors.push(
        ...nameErrors(
          field,
          tests.map((name) => ({ project, name })),
          goal,
        ),
      );
  }
  return errors;
}

/** What the trials' checks look for, whatever the spaces and lines between its words. */
const plain = (text: string) => text.replace(/\s+/g, " ").trim();

/** The part of a check's output around what was expected of it. */
function around(output: string, expected: string): string {
  const at = output.indexOf(expected);
  return output.slice(Math.max(0, at - 200), at + expected.length + 400);
}

/**
 * Makes each break of a task's trials on a copy of its change, and sees whether the check that the
 * developer named fails with the words it has to fail with. Returns what each showed, or why the
 * change goes back.
 */
export async function runTrials(
  { host, worktrees, log }: Pick<GoalDependencies, "host" | "worktrees" | "log">,
  input: Pick<GoalInput, "signal">,
  step: GoalStep,
): Promise<{ readonly tried: Tried[] } | { readonly problem: string }> {
  const { trials = [] } = step.plan!;
  const signal = input.signal === undefined ? {} : { signal: input.signal };
  const tried: Tried[] = [];
  const problems: string[] = [];
  for (const [index, says] of trials.entries()) {
    const number = index + 1;
    const given = step.trials?.find(({ trial }) => trial === number);
    if (given === undefined) {
      problems.push(`Trial ${number} has no break: "${says}"`);
      continue;
    }
    const { edits, project, tests, expected } = given;
    const by = project ?? "the app's build";
    const label = `goal ${step.id} trial ${number}`;
    const folder = join(step.folder, "trials", String(number));
    mkdirSync(folder, { recursive: true });
    /** What the check says when it fails, or null when it passes. */
    const said = await onCheckout(worktrees, folder, step.tip!, async (source) => {
      const problem = editProblem(source, edits);
      if (problem !== null) return { problem };
      if (project !== null) {
        const filter = testFilter(tests);
        const outcome = await host.test({
          label,
          source,
          project,
          desktop: false,
          folder: join(folder, "tests"),
          ...(tests.length === 0 ? {} : { filter }),
          ...signal,
        });
        return { output: outcome.passed ? null : outcome.failures.join("\n") };
      }
      const buildLog = join(folder, "build.log");
      const status = await host.build({
        label,
        source,
        output: join(folder, "build"),
        log: buildLog,
        signal: input.signal ?? new AbortController().signal,
      });
      if (status > 1) throw new Error(`${label}: the build script exited with ${status}.`);
      const text = existsSync(buildLog) ? readFileSync(buildLog, "utf8") : "";
      return { output: status === 0 ? null : buildErrors(text) };
    });
    const found = "problem" in said ? null : said.output;
    const isNoticed = found !== null && plain(found).includes(plain(expected));
    log(`Goal step ${step.id}: trial ${number} was ${isNoticed ? "noticed" : "not noticed"}.`);
    if (isNoticed) {
      const files = edits.map(({ file }) => file);
      tried.push({ says, files, by, shown: around(plain(found), plain(expected)) });
    } else {
      const why =
        "problem" in said
          ? `its break cannot be made: ${said.problem}`
          : found === null
            ? `${by} still passes with its break`
            : `${by} fails with its break, but does not say "${expected}": ${found.slice(0, 3000)}`;
      problems.push(`Trial ${number}, "${says}": ${why}`);
    }
  }
  return problems.length === 0 ? { tried } : { problem: problems.join("\n\n") };
}
