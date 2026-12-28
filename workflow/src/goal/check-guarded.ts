// Checks that a build and its source keep every goal that was met, for CI and by hand.
//   node --import tsx workflow/src/goal/check-guarded.ts <project folder> <folder of the built app>
// It needs the built `Parity.ModelClosure` once a goal that it measures was met. Exit
// status: 0 every goal still holds; 1 one is broken, or a record does not fit its goal's file;
// 2 wrong usage or a check that could not run.
import { join, resolve } from "node:path";
import { brokenWaysOf } from "../coverage/source-ways.js";
import { harnessRoot } from "../harness-root.js";
import { createScratchFolder } from "../host/scratch-folder.js";
import { SetupError } from "../host/setup-error.js";
import type { SourceGoal } from "./goal-file.js";
import { measureGoal } from "./goal-measure.js";
import { checkGuarded } from "./guarded-goals.js";
import type { MeasureReport } from "./model-assessment.js";

async function closureOf(root: string, goal: SourceGoal, app: string): Promise<MeasureReport> {
  const scratch = createScratchFolder("guarded-goal-");
  try {
    const output = join(scratch.path, "closure.json");
    const report = await measureGoal({ harness: harnessRoot, project: root, goal, app, source: root, output });
    if (typeof report === "string")
      throw new SetupError(`The goal ${goal.name} could not be measured: ${report}`);
    return report;
  } finally {
    scratch.remove();
  }
}

const [project, app] = process.argv.slice(2);
if (project === undefined || app === undefined) {
  console.error("usage: check-guarded.ts <project folder> <folder of the built app>");
  process.exitCode = 2;
} else {
  try {
    const root = resolve(project);
    const { kept, problems } = await checkGuarded(
      root,
      (goal) => closureOf(root, goal, resolve(app)),
      (goal) => brokenWaysOf(root, goal),
    );
    for (const problem of problems) console.error(problem);
    console.log(`Met goals this build keeps: ${kept.length === 0 ? "none" : kept.join(", ")}`);
    process.exitCode = problems.length === 0 ? 0 : 1;
  } catch (error) {
    if (!(error instanceof SetupError)) throw error;
    console.error(error.message);
    process.exitCode = 2;
  }
}
