import { deepEqual, equal, throws } from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { readBlocks } from "../src/blocks/block-lists.js";
import { requireGoalBlocks } from "../src/blocks/goal-blocks.js";
import { SourceGoalSchema } from "../src/goal/goal-file.js";
import { countKey, guardLines, isWorse, type CountGuard } from "../src/goal/guards.js";
import { harnessRoot } from "../src/harness-root.js";
import { parseArguments } from "../src/options/arguments.js";
import { resolveRunOptions } from "../src/options/run-options.js";
import { addBlock } from "./block-fixtures.js";
import { scratch } from "./diagnosis-fixtures.js";
import { fixtureGoal, writeGoals } from "./goal-fixtures.js";

const size: CountGuard = {
  name: "size",
  about: "The app stays small.",
  why: "New libraries make it bigger.",
  check: { block: "sizes", measure: { of: "app", in: "bytes" }, number: "bytes", better: "less" },
  taken: "wave",
};
const loads = {
  name: "loads",
  about: "It still loads.",
  why: "Loading moves.",
  check: { project: "tests/Unit.csproj", test: "Unit.ModelTests.Loads" },
  taken: "task",
};

/** What the goal's file says is wrong with these guards. */
function wrong(...guards: object[]): string[] {
  const read = SourceGoalSchema.safeParse({ ...fixtureGoal, guards });
  return read.success ? [] : read.error.issues.map(({ message }) => message);
}

test("a goal names counts and tests as guards, and only those that protect something", () => {
  deepEqual(wrong(size, loads), []);
  deepEqual(wrong(size, { ...loads, name: "size" }), ["two guards are named size"]);
  const { tool, ...rest } = fixtureGoal.measure;
  const same = { ...size, check: { ...size.check, block: tool, measure: { ...rest, tool } } };
  deepEqual(wrong(same), ["the guard size counts what the goal's own measure counts"]);
  deepEqual(wrong({ ...loads, check: { ...loads.check, project: "other.csproj" } }), [
    "the guard's test Unit.ModelTests.Loads is in other.csproj, not a test project of the goal",
  ]);
  // All tests run before the goal's end, so none can wait for it; and an empty list says nothing.
  equal(wrong({ ...loads, taken: "finish" }).length, 1);
  equal(wrong().length, 1);
});

test("a number that is the same is not worse, and the smallest loss is", () => {
  const { check } = size;
  deepEqual(
    [4, 5, 5.0001].map((now) => isWorse(now, 5, check)),
    [false, false, true],
  );
  const more = { ...check, better: "more" } as const;
  deepEqual(
    [4.9999, 5, 6].map((now) => isWorse(now, 5, more)),
    [true, false, false],
  );
});

test("a count is known by what is counted, not by its words or by the order in the file", () => {
  const { check } = size;
  const key = countKey(size);
  equal(countKey({ ...size, about: "Other words." }), key);
  equal(countKey({ ...size, check: { ...check, measure: { in: "bytes", of: "app" } } }), key);
  equal(countKey({ ...size, check: { ...check, better: "more" } }) === key, false);
  equal(countKey({ ...size, check: { ...check, measure: { of: "app" } } }) === key, false);
});

test("a goal without guards says nothing of them to a model", () => {
  deepEqual(guardLines(undefined), []);
  equal(guardLines([size]).at(-1), "- size: The app stays small. (New libraries make it bigger.)");
});

test("no thread starts on a goal whose guard has no block, or one in reach of its steps", () => {
  const root = scratch("goal-guards-");
  const goal = { ...fixtureGoal, guards: [size] };
  const read = () => readBlocks(harnessRoot, root);
  throws(() => requireGoalBlocks(goal, read), /No block is named 'sizes'/);
  writeFileSync(join(writeGoals(root), "plain-model.json"), JSON.stringify(goal));
  const start = parseArguments(["--goal", "plain-model"]);
  if (start.kind !== "start") throw new Error("expected a start");
  const resolve = () => resolveRunOptions(start.arguments, {}, { LOCALAPPDATA: root }, root);
  throws(resolve, /No block is named 'sizes'/);
  addBlock(root, "sizes", "measure", "say({});");
  deepEqual(resolve().goal!.file, goal);
  throws(
    () => requireGoalBlocks({ ...goal, areas: ["workflow/"] }, read),
    /its steps may change them/,
  );
});
