import { join } from "node:path";
import { acceptedCommit } from "../widening/widening-service.js";
import type { GoalDependencies, GoalInput } from "./goal-service.js";
import type { PlannedTest } from "./goal-schemas.js";
import type { GoalFeedback, GoalState } from "./goal-state.js";
import { testFilter } from "./goal-task.js";
import { guardTests } from "./guards.js";

/** How many tests of each test project ran, by the project's path. */
export type TestCounts = Readonly<Record<string, number>>;

type TestedSource = {
  readonly label: string;
  /** A worktree whose index holds the source that is tested. */
  readonly source: string;
  /** Where logs and results go. */
  readonly folder: string;
  readonly desktop: boolean;
  /** How many tests each project ran before; fewer now is a failure. */
  readonly before: TestCounts;
  /** The tests that have to be among those that passed. */
  readonly required: readonly PlannedTest[];
  /** Whether nothing but the required tests has to run. */
  readonly onlyRequired?: boolean;
  /** The commit of the source, when a remote machine runs the tests. */
  readonly remoteCommit?: string;
};

/** Where the counts have the skipped tests of a project whose tests only its own report shows. */
const skippedKey = (project: string) => `${project} (skipped)`;

/** A longer filter does not fit in every system's command line; the whole project runs then. */
const longestFilter = 16_000;

/** A nested class is written with + by .NET, and with a dot by people. */
const comparable = (name: string) => name.replaceAll("+", ".");

/** The tests of a project that are not among the names of those that passed. */
function missingTests(
  tests: readonly PlannedTest[],
  project: string,
  names: readonly string[],
): string[] {
  const ran = new Set(names.map(comparable));
  return tests
    .filter((test) => test.project === project && !ran.has(comparable(test.name)))
    .map((test) => test.name);
}

type TestedProjects = {
  readonly counts: TestCounts;
  /** The methods whose tests passed, by project. */
  readonly names: Readonly<Record<string, readonly string[]>>;
};

/**
 * Runs the goal's test projects that need the desktop, or those that do not; the first that fails,
 * lost tests or changed a tracked file is the feedback.
 */
export async function runGoalTests(
  { host, worktrees }: Pick<GoalDependencies, "host" | "worktrees">,
  input: Pick<GoalInput, "goal" | "signal">,
  {
    label,
    source,
    folder,
    desktop,
    before,
    required,
    onlyRequired = false,
    remoteCommit,
  }: TestedSource,
): Promise<TestedProjects | { readonly failed: GoalFeedback }> {
  const names: Record<string, readonly string[]> = {};
  const counts: Record<string, number> = {};
  const failed = (...lines: string[]) => ({
    failed: { source: "tests" as const, text: lines.join("\n"), folders: [] },
  });
  for (const { project } of input.goal.goal.acceptance.tests.filter(
    (item) => item.desktop === desktop,
  )) {
    const wanted = required.filter((test) => test.project === project).map((test) => test.name);
    if (onlyRequired && wanted.length === 0) continue;
    const filter = testFilter([...new Set(wanted)]);
    const isFiltered = onlyRequired && filter.length <= longestFilter;
    const outcome = await host.test({
      label,
      source,
      project,
      desktop,
      folder,
      ...(isFiltered ? { filter } : {}),
      ...(remoteCommit === undefined ? {} : { remoteCommit }),
      ...(input.signal === undefined ? {} : { signal: input.signal }),
    });
    const changed = worktrees.unstaged(source);
    if (changed.length > 0)
      return failed(
        `Building or running ${project} changed files of the source: ` +
          `${changed.slice(0, 10).join(", ")}. No build or test may write there.`,
      );
    if (!outcome.passed) {
      const what =
        outcome.stage === "build" ? `${project} does not build:` : `Tests of ${project} fail:`;
      return failed(what, ...outcome.failures);
    }
    const expected = before[project] ?? 0;
    if (outcome.tests < expected)
      return failed(
        `${project} ran ${outcome.tests} tests, and ${expected} before the change. ` +
          "Every test has to stay and to run.",
      );
    const { skipped } = outcome;
    // Before the first step there is nothing to compare with.
    const skippedBefore = before[skippedKey(project)];
    if (skipped !== undefined && skippedBefore !== undefined && skipped > skippedBefore)
      return failed(
        `${project} skipped ${skipped} tests, and ${skippedBefore} before the change. No test ` +
          "may be skipped that was not before.",
      );
    const missing = missingTests(required, project, outcome.names);
    if (missing.length > 0)
      return failed(
        `These tests of ${project} did not run and pass, and the task, an accepted one ` +
          `before it or a guard names them: ${missing.join(", ")}`,
      );
    counts[project] = outcome.tests;
    if (skipped !== undefined) counts[skippedKey(project)] = skipped;
    names[project] = outcome.names;
  }
  return { counts, names };
}

/**
 * Runs every test project on the accepted source before the thread's first step, so no step is
 * blamed for a test that this machine cannot pass, and later steps cannot lose a test unnoticed.
 * Of `planned`, the tests that accepted steps named, those that are still there have to stay; the
 * tests that the goal's guards name have to be there.
 */
export async function testBaseline(
  dependencies: Pick<GoalDependencies, "host" | "worktrees" | "log">,
  input: GoalInput,
  folder: string,
  planned: readonly PlannedTest[],
): Promise<GoalState> {
  const { host, worktrees, log } = dependencies;
  const guards = guardTests(input.goal.goal.guards);
  const source = join(folder, "source");
  host.stopTests(source);
  worktrees.remove(source);
  const commit = acceptedCommit(input.accepted);
  worktrees.addDetached(source, commit);
  try {
    let counts: TestCounts = {};
    const gone: string[] = [];
    for (const desktop of [false, true]) {
      const hasTests = input.goal.goal.acceptance.tests.some((item) => item.desktop === desktop);
      const isRemote =
        desktop && hasTests && (await host.place(commit, input.options, input.signal)) === "remote";
      const tested = await runGoalTests(dependencies, input, {
        label: `goal ${desktop ? "window tests" : "tests"} baseline`,
        source,
        folder: join(folder, "tests"),
        desktop,
        before: {},
        required: guards,
        ...(isRemote ? { remoteCommit: commit } : {}),
      });
      if ("failed" in tested) {
        const reason =
          "the app's tests fail before any step, which no step can be judged by: " +
          tested.failed.text.slice(0, 2000);
        return { ...input.goal, status: "unmet", reason };
      }
      counts = { ...counts, ...tested.counts };
      for (const [project, names] of Object.entries(tested.names))
        gone.push(...missingTests(planned, project, names).map((name) => `${project} ${name}`));
    }
    if (gone.length > 0) log(`Planned tests that somebody took away since: ${gone.join(", ")}.`);
    const plannedTests = planned.filter((test) => {
      const isGoals = counts[test.project] !== undefined;
      return isGoals && !gone.includes(`${test.project} ${test.name}`);
    });
    const kept = new Map([...plannedTests, ...guards].map((test) => [JSON.stringify(test), test]));
    return {
      ...input.goal,
      testBaseline: counts,
      plannedTests: [...kept.values()],
      next: "assess",
    };
  } finally {
    worktrees.remove(source);
  }
}
