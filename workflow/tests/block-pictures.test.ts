import { deepEqual, equal, notEqual, rejects } from "node:assert/strict";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { packFolder, projectBlocksFolder } from "../src/blocks/block-lists.js";
import { blockPicturesComparer, picturesBlockSha256 } from "../src/blocks/compare-pictures.js";
import { harnessRoot } from "../src/harness-root.js";
import { addBlock } from "./block-fixtures.js";
import { scratch } from "./diagnosis-fixtures.js";

type Row = { readonly case: string; readonly capture: string; readonly status: string; readonly failure: string | null };
const row = (capture: string, status: string, failure: string | null = null): Row =>
  ({ case: "a", capture, status, failure });

/** The harness's block over a tool that ends with `ended` and writes a report. */
function compared(ended: number, status: string, rows: readonly Row[]) {
  const project = scratch("block-pictures-");
  const folder = projectBlocksFolder(project);
  mkdirSync(folder, { recursive: true });
  const script = "picture-differences.mjs";
  copyFileSync(join(packFolder(harnessRoot, "pictures"), script), join(folder, script));
  writeFileSync(join(folder, "tool.mjs"), `
    import { mkdirSync, writeFileSync } from "node:fs";
    const args = process.argv.slice(2);
    const run = args[args.indexOf("--run") + 1];
    writeFileSync(run + "/args.json", JSON.stringify(args));
    mkdirSync(run + "/compare", { recursive: true });
    writeFileSync(run + "/compare/report.json", ${JSON.stringify(JSON.stringify({ status, rows }))});
    process.exitCode = ${ended};`);
  const block = {
    name: "picture-differences", does: "Compares.", places: ["compare-pictures"], minutes: 1,
    files: [script, "tool.mjs"], command: ["node", script, process.execPath, "tool.mjs"],
  };
  writeFileSync(join(folder, "blocks.json"), JSON.stringify({ schemaVersion: 1, blocks: [block] }));
  const run = scratch("block-pictures-run-");
  const compare = (readText = true, textData: string | null = null) =>
    blockPicturesComparer(harnessRoot, project)({ run, readText, textData, folder: join(run, "runs") });
  const last = (file: string) =>
    JSON.parse(readFileSync(join(run, "runs", readdirSync(join(run, "runs")).sort().at(-1)!, file), "utf8"));
  const args = () => JSON.parse(readFileSync(join(run, "args.json"), "utf8")) as string[];
  return { run, compare, args, answer: () => last("answer.json") };
}

test("the report's status is the answer, and each picture that is not the same is a finding", async () => {
  const same = compared(0, "clear", [row("one", "passed")]);
  equal(await same.compare(), "clear");
  deepEqual(same.answer().findings, []);
  deepEqual(same.args(), ["--run", same.run]);
  await same.compare(false, "/texts");
  deepEqual(same.args(), ["--run", same.run, "--no-ocr", "--tessdata", "/texts"]);

  const other = compared(1, "differences", [row("one", "passed"), row("two", "analyzed"), row("three", "size-mismatch")]);
  equal(await other.compare(), "differences");
  deepEqual(other.answer().findings, [{ says: "a/two: analyzed" }, { says: "a/three: size-mismatch" }]);

  const many = compared(1, "differences", Array.from({ length: 25 }, (_, index) => row(`${index}`, "analyzed")));
  await many.compare();
  equal(many.answer().findings.at(-1).says, "and 5 more");

  // A planned picture that nobody took leaves no row, and is a failure still.
  const lost = compared(2, "analysis-failures", [row("one", "passed")]);
  equal(await lost.compare(), "analysis-failures");
  equal(lost.answer().outcome, "failed");
});

test("a tool that breaks or contradicts its report has compared nothing", async () => {
  await rejects(compared(3, "clear", []).compare(), /ended with status 1: [\s\S]*ended with 3/);
  await rejects(compared(0, "differences", []).compare(), /its report says 'differences'/);
});

test("a project's own block compares its pictures, and an unclear answer is a setup error", async () => {
  const run = scratch("block-pictures-own-");
  const own = (text: string) => {
    const project = scratch("block-pictures-project-");
    addBlock(project, "own", "compare-pictures", text);
    const compare = () => blockPicturesComparer(harnessRoot, project)(
      { run, readText: true, textData: null, folder: join(run, "runs") });
    return { project, compare };
  };
  const clear = own('say({ output: { status: "clear" } });');
  equal(await clear.compare(), "clear");
  await rejects(own("say({});").compare(), /compared no pictures/);
  await rejects(own('say({ output: { status: "differences" } });').compare(), /passed with 'differences'/);
  await rejects(
    own('say({ outcome: "failed", findings: [{ says: "x" }], output: { status: "clear" } });').compare(),
    /failed with 'clear'/,
  );
  notEqual(await picturesBlockSha256(harnessRoot, clear.project), await picturesBlockSha256(harnessRoot, run));
});
