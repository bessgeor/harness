import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { adapter } from "../adapter.js";
import { freshFolder } from "../blocks/run-block.js";
import { onCheckout } from "../goal/goal-block-runs.js";
import { inAreas, isCompared, type SourceGoal } from "../goal/goal-file.js";
import { buildErrors } from "../goal/goal-host.js";
import type { GoalDependencies, GoalInput } from "../goal/goal-service.js";
import { testFilter } from "../goal/goal-task.js";
import { runGoalTests } from "../goal/goal-tests.js";
import type { Harm } from "../goal/guard-prompts.js";
import { countNow } from "../goal/guard-runs.js";
import { countGuards, guardTests, isWorse, type Guard } from "../goal/guards.js";
import { unsafePath } from "../repair/repair-schemas.js";
import { acceptedCommit } from "../widening/widening-service.js";

type Dependencies = Pick<
  GoalDependencies,
  "blocks" | "host" | "log" | "repositoryRoot" | "worktrees"
>;

export type Tried = { readonly guard: Guard; readonly harm: Harm };

/** Makes the edits in a checkout; returns why one of them cannot be made. */
export function harmProblem(goal: SourceGoal, source: string, { edits }: Harm): string | null {
  const tests = goal.acceptance.tests.map(({ project }) => dirname(project));
  for (const { file, old, new: text } of edits) {
    if (unsafePath(file) || !inAreas(goal.areas, file))
      return `${file} is in no folder of the goal`;
    if (isCompared(goal)) {
      if (tests.some((folder) => folder === "." || file.startsWith(`${folder}/`)))
        return `${file} belongs to a test project`;
    } else if (!adapter.compiledFolders.some((folder) => file.startsWith(`${folder}/`))) {
      // There a test project is the name of a command, which says nothing about files.
      return `${file} is in no source folder of the app: ${adapter.compiledFolders.join(", ")}`;
    }
    const path = join(source, file);
    if (!existsSync(path)) return `there is no ${file}`;
    const before = readFileSync(path, "utf8");
    // A model writes the line ends of its own answer.
    const ends = before.includes("\r\n") ? "\r\n" : "\n";
    const as = (part: string) => part.replaceAll("\r\n", "\n").replaceAll("\n", ends);
    const parts = before.split(as(old));
    if (parts.length !== 2)
      return `the text to replace is ${parts.length - 1} times in ${file}, not once`;
    writeFileSync(path, parts.join(as(text)));
  }
  return null;
}

/** Why the guard does not notice the harm; null when it does. */
async function unnoticed(
  dependencies: Dependencies,
  input: GoalInput,
  { guard, harm }: Tried,
  start: number | undefined,
  runs: string,
): Promise<string | null> {
  const { host, worktrees } = dependencies;
  const { goal } = input.goal;
  const signal = input.signal === undefined ? {} : { signal: input.signal };
  const folder = freshFolder(runs, `harm-${guard.name}`);
  mkdirSync(folder, { recursive: true });
  return onCheckout(worktrees, folder, acceptedCommit(input.accepted), async (source) => {
    const problem = harmProblem(goal, source, harm);
    if (problem !== null) return `its harm cannot be made: ${problem}`;
    const commit = worktrees.commitAll(source, `Trial of the guard ${guard.name}\n`);
    if (commit === null) return "its harm changes nothing";
    const { check } = guard;
    const label = `guard ${guard.name} trial`;
    if ("test" in check) {
      const { project, test } = check;
      const filter = testFilter([test]);
      const shown = await host.test({
        label,
        source,
        project,
        desktop: false,
        filter,
        folder: join(folder, "tests"),
        ...signal,
      });
      // A project's own command runs every test, so another one may have failed. The report names
      // a failed test after its class, which the guard may leave out.
      const isIt = (name: string) => name === test || name.endsWith(`.${test}`);
      const isOther =
        !isCompared(goal) &&
        !shown.passed &&
        shown.stage === "tests" &&
        shown.names?.some(isIt) !== true;
      if (shown.passed || isOther)
        return `its test ${test} still passes with the harm "${harm.says}"`;
      return shown.stage === "tests"
        ? null
        : `its harm does not build: ${shown.failures.join("; ").slice(0, 2000)}`;
    }
    const output = join(folder, "build");
    const buildLog = join(folder, "build.log");
    const status = await host.build({
      label,
      source,
      output,
      log: buildLog,
      signal: input.signal ?? new AbortController().signal,
    });
    if (status === 1) {
      const said = existsSync(buildLog) ? readFileSync(buildLog, "utf8") : "";
      return `its harm does not build: ${buildErrors(said).slice(0, 2000)}`;
    }
    if (status !== 0) throw new Error(`${label}: the build script exited with ${status}.`);
    const harmed = { commit, app: join(output, "bin"), runs: join(folder, "counts") };
    const [counted] = await countNow(dependencies, input, countGuards([guard]), harmed);
    const { now } = counted!;
    return now === null || isWorse(now, start!, check)
      ? null
      : `it is ${now} with the harm "${harm.says}" and ${start} without, so it notices nothing`;
  });
}

/**
 * Tries guards before anyone relies on them: each number is counted twice on the accepted source,
 * each test runs there, and then each guard has to fail on a copy with a change that does the harm.
 * Returns today's numbers, and what is wrong with a guard.
 */
export async function tryGuards(
  dependencies: Dependencies,
  thread: GoalInput,
  goal: SourceGoal,
  tried: readonly Tried[],
  runs: string,
) {
  const { host, worktrees, log } = dependencies;
  const input: GoalInput = { ...thread, goal: { ...thread.goal, goal } };
  const commit = acceptedCommit(thread.accepted);
  const guards = tried.map(({ guard }) => guard);
  const source = { commit, app: join(thread.accepted.build!, "bin"), runs };
  const problems: string[] = [];
  const today: Record<string, number> = {};
  const counts = countGuards(guards);
  const first = await countNow(dependencies, input, counts, source);
  const second = await countNow(dependencies, input, counts, source);
  first.forEach(({ guard: { name }, now, findings }, at) => {
    const again = second[at]!.now;
    if (now === null) problems.push(`${name} cannot be counted: ${findings.join("; ")}`);
    else if (now !== again)
      problems.push(`${name} was ${now} and then ${again} on the same source, so it varies`);
    else today[name] = now;
  });
  const required = guardTests(guards);
  if (required.length > 0) {
    const tested = await onCheckout(worktrees, runs, commit, (folder) =>
      runGoalTests({ host, worktrees }, input, {
        label: "goal guards",
        source: folder,
        folder: join(runs, "tests"),
        desktop: false,
        before: {},
        required,
        onlyRequired: true,
      }),
    );
    if ("failed" in tested) problems.push(tested.failed.text);
  }
  // A build for each harm takes minutes, so it is only made for guards that hold today.
  if (problems.length > 0) return { problems, today };
  for (const one of tried) {
    const why = await unnoticed(dependencies, input, one, today[one.guard.name], runs);
    log(
      `Goal ${goal.name}: the guard ${one.guard.name} ${why === null ? "noticed" : "missed"} its trial.`,
    );
    if (why !== null) problems.push(`${one.guard.name}: ${why}`);
  }
  return { problems, today };
}
