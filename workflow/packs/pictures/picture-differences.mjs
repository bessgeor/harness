// The block `picture-differences`: has Parity.Compare analyze a run of pictures, and answers with its status.
//   node picture-differences.mjs <program> <its first arguments>... <request file> <answer file>
// `input` of the request: `run`, the folder with the pictures, `results.json` and `coverage.json`;
// `readText`, whether to read the text in the places that differ; and `textData`, a folder with
// language data for that, or null. The report and the crops go to `compare/` in the run's folder.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const shown = 20;
const [program, ...rest] = process.argv.slice(2);
const [requestFile, answerFile] = rest.splice(-2);
const { run, readText, textData } = JSON.parse(readFileSync(requestFile, "utf8")).input;

const args = [...rest, "--run", run];
if (!readText) args.push("--no-ocr");
if (textData !== null) args.push("--tessdata", textData);
const ended = spawnSync(program, args, { stdio: ["ignore", "inherit", "inherit"] });
if (ended.error) throw ended.error;
// 0 says that nothing differs, 1 that something does, 2 that a picture could not be analyzed.
if (![0, 1, 2].includes(ended.status)) throw new Error(`${program} ended with ${ended.status}`);

const { status, rows } = JSON.parse(readFileSync(join(run, "compare", "report.json"), "utf8"));
if (["clear", "differences", "analysis-failures"][ended.status] !== status)
  throw new Error(`${program} ended with ${ended.status}, but its report says '${status}'`);
const others = rows
  .filter((row) => row.status !== "passed")
  .map((row) => `${row.case}/${row.capture}: ${row.failure ?? row.status}`);
const findings = [
  ...others.slice(0, shown),
  ...(others.length > shown ? [`and ${others.length - shown} more`] : []),
];
if (status !== "clear" && findings.length === 0) findings.push(`the report says '${status}'`);
const answer = {
  schemaVersion: 1,
  outcome: status === "clear" ? "passed" : "failed",
  findings: status === "clear" ? [] : findings.map((says) => ({ says })),
  proof: [],
  output: { status },
};
writeFileSync(answerFile, JSON.stringify(answer));
