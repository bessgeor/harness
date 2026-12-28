import { deepEqual, equal, throws } from "node:assert/strict";
import { test } from "node:test";
import { blocksFolder, coreBlocks, readBlocks } from "../src/blocks/block-lists.js";
import { goalPlaces, goalPrograms, type GoalBlocks } from "../src/blocks/goal-blocks.js";
import { SourceGoalSchema } from "../src/goal/goal-file.js";
import { harnessRoot } from "../src/harness-root.js";
import { SetupError } from "../src/host/setup-error.js";
import { parseArguments } from "../src/options/arguments.js";
import { resolveRunOptions } from "../src/options/run-options.js";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { addBlock } from "./block-fixtures.js";
import { scratch } from "./diagnosis-fixtures.js";
import { fixtureGoal, writeGoals } from "./goal-fixtures.js";

/** A project with a block for each place. */
function project(): string {
  const root = scratch("goal-blocks-");
  for (const place of goalPlaces) addBlock(root, `own-${place}`, place, "say({});");
  return root;
}

const root = project();
const measure = { tool: "model-closure" };
const read = () => readBlocks(harnessRoot, root);
const programs = (blocks: GoalBlocks, areas: readonly string[] = ["src/"]) =>
  goalPrograms({ name: "plain", areas, blocks, measure }, read);
const refused = (message: RegExp, blocks: GoalBlocks, areas?: readonly string[]) =>
  throws(
    () => programs(blocks, areas),
    (error) => error instanceof SetupError && message.test(error.message),
  );
const none = { "build-task": [], "check-task": [], "close-wave": [], finish: [] };

/** Every place with its standard block. */
const standard: GoalBlocks = {
  "build-task": ["develop-review"],
  "check-task": ["step-checks"],
  "close-wave": ["whole-checks"],
  finish: ["goal-audit"],
};

test("a goal that names no blocks, or only the standard ones, has nothing else to run", () => {
  const unread = () => {
    throw new Error("nothing asks for the lists");
  };
  deepEqual(goalPrograms({ name: "plain", areas: ["src/"], measure }, unread), none);
  deepEqual(programs(standard), none);
  deepEqual(Object.values(standard).flat(), coreBlocks.map(({ name }) => name));
});

test("a goal's own blocks run beside the standard ones, in their order", () => {
  addBlock(root, "second", "check-task", "say({});");
  const found = programs({
    "check-task": ["second", "step-checks", "own-check-task"],
    finish: ["goal-audit", "own-finish"],
  });
  deepEqual(found["check-task"].map(({ name }) => name), ["second", "own-check-task"]);
  deepEqual(found.finish.map(({ name }) => name), ["own-finish"]);
  deepEqual(found["close-wave"], []);
});

test("a goal without a review, a check or a proof is refused", () => {
  refused(/build-task without 'develop-review'/, { "build-task": [] });
  refused(/check-task without 'step-checks'/, { "check-task": ["own-check-task"] });
  refused(/close-wave without 'whole-checks'/, { "close-wave": [] });
  refused(/finish without 'goal-audit'/, { finish: ["own-finish"] });
});

test("a name that is unknown or for another place is refused", () => {
  refused(/No block is named 'typo'/, { "check-task": ["step-checks", "typo"] });
  refused(/'own-finish' is a block for finish, not for check-task/, {
    "check-task": ["step-checks", "own-finish"],
  });
  refused(/only the harness's own block can work/, {
    "build-task": ["develop-review", "own-build-task"],
  });
  const twice = { ...fixtureGoal, blocks: { finish: ["goal-audit", "goal-audit"] } };
  equal(SourceGoalSchema.safeParse(twice).success, false);
  const unknownPlace = { ...fixtureGoal, blocks: { "read-fixtures": ["facts"] } };
  equal(SourceGoalSchema.safeParse(unknownPlace).success, false);
});

test("a goal whose steps could change the blocks that judge them is refused", () => {
  const blocks = { "check-task": ["step-checks", "own-check-task"] };
  for (const area of ["workflow/", blocksFolder, `${blocksFolder}checks/`]) {
    refused(/its steps may change them/, blocks, ["src/", area]);
  }
  deepEqual(programs(standard, ["workflow/"]), none);
});

test("a thread does not start on a goal that names a block wrongly", () => {
  const folder = writeGoals(root);
  const start = parseArguments(["--goal", "plain-model"]);
  if (start.kind !== "start") throw new Error("expected a start");
  const resolve = (blocks: GoalBlocks) => {
    writeFileSync(join(folder, "plain-model.json"), JSON.stringify({ ...fixtureGoal, blocks }));
    return resolveRunOptions(start.arguments, {}, { LOCALAPPDATA: root }, root).goal!.file;
  };
  throws(() => resolve({ "check-task": ["typo"] }), /plain-model names blocks for check-task/);
  throws(() => resolve({ "check-task": ["step-checks", "typo"] }), /No block is named 'typo'/);
  deepEqual(resolve(standard), { ...fixtureGoal, blocks: standard });
});
