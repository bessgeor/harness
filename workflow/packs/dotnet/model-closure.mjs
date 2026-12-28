// The block `model-closure`: has Parity.ModelClosure read a compiled library, and answers with its report.
//   node model-closure.mjs <program> <its first arguments>... <request file> <answer file>
// `input` of the request: `app`, the folder of the built app, and `measure`, as the goal's file has it.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const shown = 20;
const [program, ...rest] = process.argv.slice(2);
const [requestFile, answerFile] = rest.splice(-2);
const { folders, input } = JSON.parse(readFileSync(requestFile, "utf8"));
const { assembly, root, forbiddenNamespaces, targetFramework } = input.measure;

const answer = (findings, more = {}) => {
  const outcome = findings.length === 0 ? "passed" : "failed";
  const said = findings.map((says) => ({ says }));
  const whole = { schemaVersion: 1, outcome, findings: said, proof: [], ...more };
  writeFileSync(answerFile, JSON.stringify(whole));
};

function check() {
  const library = join(input.app, assembly);
  if (!existsSync(library)) return answer([`the build has no ${assembly}`]);
  const proof = "model-closure.json";
  const output = join(folders.proof, proof);
  const forbidden = forbiddenNamespaces.flatMap((name) => ["--forbid", name]);
  const args = [...rest, "--assembly", library, "--root", root, ...forbidden, "--output", output];
  const run = spawnSync(program, args, { stdio: ["ignore", "inherit", "inherit"] });
  if (run.error) throw run.error;
  if (run.status === 3)
    return answer([`${assembly} could not be checked: is ${root} still there?`]);
  // 1 says that the report lists findings.
  if (run.status !== 0 && run.status !== 1) throw new Error(`${program} ended with ${run.status}`);
  const report = JSON.parse(readFileSync(output, "utf8"));
  const uses = report.findings.map(
    ({ type, member, kind, target }) => `${type}.${member}: ${kind} ${target}`,
  );
  const findings = [
    ...(report.targetFramework.startsWith(targetFramework)
      ? []
      : [`${assembly} targets ${report.targetFramework || "nothing"}, not ${targetFramework}`]),
    ...uses.slice(0, shown),
    ...(uses.length > shown ? [`and ${uses.length - shown} more`] : []),
  ];
  return answer(findings, { proof: [proof], output: report });
}

check();
