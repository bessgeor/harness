import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { projectBlocksFolder } from "../src/blocks/block-lists.js";
import type { BlockPlace } from "../src/blocks/envelope.js";

/** What every block of the tests starts with: `asked`, its request, and `say`, which answers. */
export const blockHead = [
  'import { existsSync, readFileSync, writeFileSync } from "node:fs";',
  "const [request, answer] = process.argv.slice(-2);",
  'const asked = JSON.parse(readFileSync(request, "utf8"));',
  "const say = (rest) => writeFileSync(answer, JSON.stringify(",
  '  { schemaVersion: 1, outcome: "passed", findings: [], proof: [], ...rest }));',
].join("\n");

/** Adds a block with this program to the project's list. */
export function addBlock(project: string, name: string, place: BlockPlace, text: string): void {
  const folder = projectBlocksFolder(project);
  const path = join(folder, "blocks.json");
  mkdirSync(folder, { recursive: true });
  const list = existsSync(path)
    ? (JSON.parse(readFileSync(path, "utf8")) as { blocks: object[] })
    : { blocks: [] };
  const files = [`${name}.mjs`];
  const entry = { name, does: "Checks.", places: [place], command: ["node", ...files], files, minutes: 1 };
  writeFileSync(path, JSON.stringify({ schemaVersion: 1, blocks: [...list.blocks, entry] }));
  writeFileSync(join(folder, files[0]!), `${blockHead}\n${text}\n`);
}

/** A program that fails while a file of the work says `word`, and says so at its second line. */
export const refusing = (file: string, word: string) => `
  const text = readFileSync(asked.folders.work + ${JSON.stringify(`/${file}`)}, "utf8");
  say(text.includes(${JSON.stringify(word)})
    ? { outcome: "failed", findings: [{ says: "It says ${word}.", file: ${JSON.stringify(file)}, line: 2 }] }
    : {});`;

/** A program for `measure` that counts the word it is asked for in a file, if the work has it. */
export const counting = (file: string) => `
  const path = asked.folders.work + ${JSON.stringify(`/${file}`)};
  const text = existsSync(path) ? readFileSync(path, "utf8") : "";
  const found = text.split(asked.input.measure.word).slice(1).map((_, at) => at);
  const findings = found.map((at) => ({ says: "The word is there, " + (at + 1) + "." }));
  say({ outcome: found.length > 0 ? "failed" : "passed", findings, output: { words: { found } } });`;
