import { deepEqual, doesNotThrow, equal, match, throws } from "node:assert/strict";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { originalApp, readAdapter } from "../src/adapter.js";
import type { Worktrees } from "../src/git/worktrees.js";
import { requireFit } from "../src/goal/goal-fit.js";
import { readGoalFile, SourceGoalSchema, type SourceGoal } from "../src/goal/goal-file.js";
import { changedTests, guardStep } from "../src/goal/goal-guard.js";
import type { GoalHost } from "../src/goal/goal-host.js";
import { taskErrors } from "../src/goal/goal-schemas.js";
import type { GoalInput } from "../src/goal/goal-service.js";
import { verifyCommand } from "../src/goal/goal-task.js";
import { runGoalTests } from "../src/goal/goal-tests.js";
import { harnessRoot } from "../src/harness-root.js";
import { SetupError } from "../src/host/setup-error.js";
import { parseArguments } from "../src/options/arguments.js";
import { resolveRunOptions } from "../src/options/run-options.js";
import type { Patch } from "../src/repair/patch.js";
import { scratch } from "./diagnosis-fixtures.js";
import { fixtureCoverageGoal, fixtureGoal, goalPlan } from "./goal-fixtures.js";

const project = join(harnessRoot, "workflow", "tests", "scratch-project");
const tally = readAdapter(join(project, "workflow", "adapter.json"));
const quiet = readGoalFile(project, "quiet-library", SourceGoalSchema, tally);
const chummer = originalApp();

const misfit = (goal: Parameters<typeof requireFit>[0], adapter: typeof tally, message: RegExp) =>
  throws(
    () => requireFit(goal, adapter),
    (error) => error instanceof SetupError && message.test(error.message),
  );

test("a goal has to fit its project: what it asks for is there, and something judges each step", () => {
  doesNotThrow(() => requireFit(quiet, tally));
  doesNotThrow(() => requireFit(fixtureGoal, chummer));
  doesNotThrow(() => requireFit(fixtureCoverageGoal, chummer));
  // A project with an original compares every step with it, so its goals cannot leave that out.
  misfit(quiet, chummer, /acceptance\.comparison is missing/);
  misfit(fixtureCoverageGoal, tally, /covers an original app/);
  misfit(fixtureGoal, tally, /is compared with an original app/);
  const statements = [{ says: "It looks the same.", proof: "comparison" as const, kept: "measure" as const }];
  misfit({ ...quiet, statements }, tally, /is compared with an original app/);

  const tested = (...tests: SourceGoal["acceptance"]["tests"]) => ({ ...quiet, acceptance: { tests } });
  misfit(tested({ project: "unit", desktop: false }), tally, /'unit' is none of .*: all/);
  misfit(tested({ project: "all", desktop: true }), tally, /asks for a desktop/);
  misfit(tested(), tally, /would notice what a step breaks/);
  const standard = { "check-task": ["step-checks"], "close-wave": ["whole-checks"] };
  misfit({ ...tested(), blocks: standard }, tally, /would notice what a step breaks/);
  // Neither a block at the end alone nor the measure sees what a single step breaks.
  misfit({ ...tested(), blocks: { finish: ["goal-audit", "own"] } }, tally, /would notice/);
  doesNotThrow(() => requireFit({ ...tested(), blocks: { "check-task": ["step-checks", "own"] } }, tally));
});

test("a thread without an original works toward a goal and does nothing else", () => {
  const root = scratch("goal-only-");
  cpSync(project, root, { recursive: true });
  const options = (...args: string[]) => {
    const command = parseArguments(args);
    if (command.kind !== "start") throw new Error("no start");
    return resolveRunOptions(command.arguments, {}, { LOCALAPPDATA: root }, root, tally);
  };
  const { goal, isGoalOnly, diagnosis, repair, widening, discovery, canonicalCache } = options("--goal", "quiet-library");
  deepEqual(
    [goal!.file.name, isGoalOnly, diagnosis, repair ?? null, widening, discovery ?? null, canonicalCache],
    ["quiet-library", true, false, null, false, null, null],
  );
  const refused = (message: RegExp, ...args: string[]) =>
    throws(() => options(...args), (error) => error instanceof SetupError && message.test(error.message));
  refused(/name one with --goal/);
  for (const given of [["--case", "a"], ["--capture", "common"], ["--case-file", "f.json"], ["--threshold", "0.5"], ["--fix-changes"]])
    refused(new RegExp(`leave out .*${given[0]}`), "--goal", "quiet-library", ...given);
  // A block that cannot be found stops the thread before anything is built.
  const path = join(root, "workflow", "goals", "quiet-library.json");
  const file = JSON.parse(readFileSync(path, "utf8")) as object;
  writeFileSync(path, JSON.stringify({ ...file, blocks: { "check-task": ["step-checks", "typo"] } }));
  refused(/No block is named 'typo'/, "--goal", "quiet-library");
});

test("a plan names no case and calls tests as the project's report does", () => {
  const plan = goalPlan({
    cases: [], files: ["src/tally.mjs"], tests: [{ project: "all", name: "a text without words has none" }],
  });
  const errors = (change: Partial<typeof plan>) => taskErrors({ ...plan, ...change }, quiet, [], ["SC1"]);
  deepEqual(errors({}), []);
  match(errors({ cases: ["build-alpha"] })[0]!, /cases has to be empty/);
  for (const name of ["two\nlines", "a: b", "` rm", "# all", " first", ""])
    equal(errors({ tests: [{ project: "all", name }] }).length > 0, true, name);
  equal(verifyCommand(plan.tests, false), "# all: a text without words has none");
});

test("a step may change any kind of file inside the areas, and none outside", () => {
  const patch = (path: string): Patch => ({
    files: [{ path, change: "modified", before: "", after: "", added: 1, removed: 0, binary: false }],
    others: [], text: "", added: 1, removed: 0,
  });
  const none = { tests: 0, rows: 0, skipped: 0 };
  const guard = (goal: SourceGoal, path: string) => guardStep(patch(path), goal, 100, none, none);
  deepEqual(guard(quiet, "src/words.py"), []);
  match(guard(quiet, "workflow/adapter.json").join(), /is outside src\/, test\//);
  match(guard(fixtureGoal, "Core/words.py").join(), /is no source file of the app/);
});

test("a step may not skip a test that ran before", async () => {
  const run = (skipped: number, before: Readonly<Record<string, number>>) => {
    const host = { test: async () => ({ passed: true, tests: 3, skipped, names: ["loads"] }) };
    return runGoalTests(
      { host: host as unknown as GoalHost, worktrees: { unstaged: () => [] } as unknown as Worktrees },
      { goal: { goal: quiet } } as unknown as GoalInput,
      { label: "goal", source: "source", folder: "tests", desktop: false, before, required: [] },
    );
  };
  const first = await run(1, {});
  if ("failed" in first) throw new Error(first.failed.text);
  deepEqual(first.counts, { all: 3, "all (skipped)": 1 });
  equal("failed" in (await run(1, first.counts)), false);
  equal("failed" in (await run(0, first.counts)), false);
  const more = await run(2, first.counts);
  match("failed" in more ? more.failed.text : "", /all skipped 2 tests, and 1 before the change/);
});

test("a kept test with a free name is no method whose text could be compared", () => {
  deepEqual(changedTests(["counts (all. of them"], ["class A {}"], ["class B {}"]), []);
});
