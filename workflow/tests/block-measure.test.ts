import { deepEqual, equal, rejects, throws } from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { measureBlock, packFolder, projectBlocksFolder } from "../src/blocks/block-lists.js";
import { measureGoal } from "../src/goal/goal-measure.js";
import { assessReport } from "../src/goal/model-assessment.js";
import { harnessRoot } from "../src/harness-root.js";
import { SetupError } from "../src/host/setup-error.js";
import { addBlock } from "./block-fixtures.js";
import { scratch } from "./diagnosis-fixtures.js";
import { fixtureGoal } from "./goal-fixtures.js";

const kinds = ["reference", "late-bound", "untyped", "interface"] as const;
const report = (uses: number, targetFramework = ".NETStandard,Version=v2.0") => ({
  schemaVersion: 1,
  root: "Model",
  targetFramework,
  assemblies: ["Core"],
  types: ["Model"],
  findings: Array.from({ length: uses }, (_, index) => ({
    type: "Model", member: `M${index}`, kind: kinds[index % kinds.length], target: "T",
  })),
  implementers: [],
});

/** A project with the pack's own block over a tool that writes `given` and ends with `status`. */
function measured(given: object, status: number, hasLibrary = true) {
  const project = scratch("goal-measure-");
  const folder = projectBlocksFolder(project);
  mkdirSync(folder, { recursive: true });
  const files = ["model-closure.mjs", "tool.mjs"];
  copyFileSync(join(packFolder(harnessRoot, "dotnet"), files[0]!), join(folder, files[0]!));
  writeFileSync(join(folder, files[1]!), `
    import { writeFileSync } from "node:fs";
    const args = process.argv.slice(2);
    writeFileSync(${JSON.stringify(join(project, "args.json"))}, JSON.stringify(args));
    writeFileSync(args[args.indexOf("--output") + 1], ${JSON.stringify(JSON.stringify(given))});
    process.exitCode = ${status};`);
  const block = {
    name: "model-closure", does: "Measures.", places: ["measure"], minutes: 1, files,
    command: ["node", files[0], process.execPath, files[1]],
  };
  writeFileSync(join(folder, "blocks.json"), JSON.stringify({ schemaVersion: 1, blocks: [block] }));
  if (hasLibrary) writeFileSync(join(project, fixtureGoal.measure.assembly), "");
  const output = join(project, "goal", "model.json");
  const measure = () =>
    measureGoal({ harness: harnessRoot, project, goal: fixtureGoal, app: project, output });
  return { project, output, measure };
}

/** What the last run answered. */
function lastAnswer(output: string) {
  const runs = `${output}-runs`;
  const run = readdirSync(runs).sort().at(-1)!;
  return JSON.parse(readFileSync(join(runs, run, "answer.json"), "utf8")) as {
    readonly outcome: string;
    readonly findings: readonly { readonly says: string }[];
  };
}

test("the library is measured with what the goal forbids, and hidden uses count", async () => {
  const { project, output, measure } = measured(report(4), 1);
  const found = await measure();
  if (typeof found === "string") throw new Error(found);
  equal(assessReport(fixtureGoal, "c", found, output).uses, 4);
  const args = JSON.parse(readFileSync(join(project, "args.json"), "utf8")) as string[];
  deepEqual(args.slice(0, -1), [
    "--assembly", join(project, "Core.dll"), "--root", "Model", "--forbid", "System.Xml", "--output",
  ]);
  // The report is kept as the tool wrote it, and measuring again replaces it.
  equal(readFileSync(output, "utf8"), JSON.stringify(report(4)));
  await measure();
  deepEqual(readdirSync(`${output}-runs`).sort(), ["model-closure-1", "model-closure-2"]);
});

test("the block passes only without a use and on the goal's framework", async () => {
  const answered = async (...given: Parameters<typeof report>) => {
    const { output, measure } = measured(report(...given), given[0] === 0 ? 0 : 1);
    await measure();
    const { outcome, findings } = lastAnswer(output);
    return [outcome, findings.length, findings[0]?.says];
  };
  deepEqual(await answered(0), ["passed", 0, undefined]);
  deepEqual(await answered(1), ["failed", 1, "Model.M0: reference T"]);
  deepEqual(await answered(25), ["failed", 21, "Model.M0: reference T"]);
  deepEqual(await answered(0, ".NETFramework,Version=v4.8.1"), [
    "failed", 1, "Core.dll targets .NETFramework,Version=v4.8.1, not .NETStandard,",
  ]);
});

test("a build that cannot be measured says why, and a tool that breaks stops the thread", async () => {
  equal(await measured(report(0), 0, false).measure(), "the build has no Core.dll");
  equal(
    await measured(report(0), 3).measure(),
    "Core.dll could not be checked: is Model still there?",
  );
  const broken = measured(report(0), 7);
  await rejects(broken.measure(), (error) => error instanceof SetupError && /ended with 7/.test(error.message));
  equal(existsSync(broken.output), false);
});

test("a goal's measure is looked up in the project's list, then in the pack for .NET", () => {
  const project = scratch("goal-measure-");
  const found = measureBlock(harnessRoot, project, "model-closure");
  deepEqual([found.home, found.folder], ["pack", packFolder(harnessRoot, "dotnet")]);
  addBlock(project, "model-closure", "measure", "say({});");
  equal(measureBlock(harnessRoot, project, "model-closure").home, "project");
  addBlock(project, "other", "finish", "say({});");
  throws(() => measureBlock(harnessRoot, project, "other"), /is a block for finish, not for measure/);
  throws(() => measureBlock(harnessRoot, project, "typo"), /No block is named 'typo'/);
});
