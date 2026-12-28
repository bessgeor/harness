import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [requestFile, answerFile] = process.argv.slice(2);
const { input, folders } = JSON.parse(readFileSync(requestFile, "utf8"));
const { folder, except } = input.measure.values;

const uses = readdirSync(join(folders.work, folder))
  .filter((name) => !except.includes(name))
  .flatMap((name) =>
    readFileSync(join(folders.work, folder, name), "utf8")
      .split("\n")
      .flatMap((line, index) =>
        /\bconsole\./.test(line)
          ? [{ in: `${folder}/${name}`, says: `line ${index + 1}: ${line.trim()}` }]
          : [],
      ),
  );
const findings = uses.map((use) => ({ says: use.says, file: use.in }));
const answer = {
  schemaVersion: 1,
  outcome: uses.length === 0 ? "passed" : "failed",
  findings,
  proof: [],
  output: { schemaVersion: 1, uses },
};
writeFileSync(answerFile, JSON.stringify(answer));
