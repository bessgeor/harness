// The block `same-text`: whether text files are the same as the ones expected.
//   node same-text.mjs <request file> <answer file>
// `input.pairs` of the request: `name`, and the full paths `expected` and `actual`. `output.differing`
// of the answer names each pair that differs, with the first lines it differs in as `text`.
import { readFileSync, writeFileSync } from "node:fs";

const [requestFile, answerFile] = process.argv.slice(2);
const { input } = JSON.parse(readFileSync(requestFile, "utf8"));

function read(path) {
  const bytes = readFileSync(path);
  const wide = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] !== 0 && bytes[1] === 0);
  return comparable(bytes.toString(wide ? "utf16le" : "utf8"));
}

/** A text with its generated IDs numbered in the order they appear, so two saves compare. */
function comparable(text) {
  const ids = new Map();
  return text
    .replace(/^\ufeff/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, (id) => {
      const known = ids.get(id.toLowerCase()) ?? `id-${ids.size + 1}`;
      ids.set(id.toLowerCase(), known);
      return known;
    });
}

/** The first lines two texts differ in. */
function difference(expected, actual) {
  const [left, right] = [expected.split("\n"), actual.split("\n")];
  let at = 0;
  while (at < left.length && left[at] === right[at]) at++;
  const show = (lines) =>
    lines
      .slice(Math.max(0, at - 1), at + 4)
      .join("\n")
      .slice(0, 600);
  return `line ${at + 1}, expected:\n${show(left)}\nbut saved:\n${show(right)}`;
}

const differing = input.pairs.flatMap(({ name, ...files }) => {
  const [expected, actual] = [read(files.expected), read(files.actual)];
  return expected === actual ? [] : [{ name, text: difference(expected, actual) }];
});
const answer = {
  schemaVersion: 1,
  outcome: differing.length === 0 ? "passed" : "failed",
  findings: differing.map(({ name, text }) => ({ says: `${name}: ${text}` })),
  proof: [],
  output: { differing },
};
writeFileSync(answerFile, JSON.stringify(answer));
