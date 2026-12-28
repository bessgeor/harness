import { equal } from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const main = fileURLToPath(new URL("../src/main.mjs", import.meta.url));

test("the tool prints the words of each file", () => {
  const folder = mkdtempSync(join(tmpdir(), "tally-"));
  try {
    writeFileSync(join(folder, "a.txt"), "one two\n three ");
    const ran = spawnSync(process.execPath, [main, "a.txt"], { cwd: folder, encoding: "utf8" });
    equal(ran.stdout, "a.txt: 3\n");
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test("the tool ends well without a file", () => {
  equal(spawnSync(process.execPath, [main]).status, 0);
});
