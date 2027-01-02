// The agent guide: AGENTS.md is read whole at the start of every session, so it stays short and names a guide for each part.
import { equal, ok } from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const rules = readFileSync(resolve(root, "AGENTS.md"), "utf8");
const guides = readdirSync(resolve(root, "docs/guide")).map((name) => `docs/guide/${name}`).sort();

/** The most AGENTS.md may hold. Move what is about one part into its guide before you raise this. */
const most = { characters: 16_000, lines: 200 };

test("AGENTS.md stays short enough to be read whole in every session", () => {
  ok(rules.length <= most.characters, `AGENTS.md has ${rules.length} characters, the most is ${most.characters}: move what is about one part into its guide in docs/guide/`);
  const lines = rules.split("\n").length;
  ok(lines <= most.lines, `AGENTS.md has ${lines} lines, the most is ${most.lines}`);
});

test("the table in AGENTS.md names every guide and no other, with the sections it holds", () => {
  const rows = [...rules.matchAll(/^\|[^|]*\| `(docs\/guide\/[^`]+)` \|([^|]*)\|/gm)].map(([, file, sections]) => ({ file, sections }));
  equal(rows.map(({ file }) => file).sort().join("\n"), guides.join("\n"));
  for (const { file, sections } of rows) {
    const named = sections.replace(/\([^)]*\)/g, "").split(",").map((name) => name.trim()).join("\n");
    const held = [...readFileSync(resolve(root, file), "utf8").matchAll(/^## (.+?)\r?$/gm)].map(([, name]) => name).join("\n");
    equal(named, held, file);
  }
});
