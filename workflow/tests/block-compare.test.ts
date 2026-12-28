import { deepEqual, equal, match, ok, rejects } from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { blockFilesComparer } from "../src/blocks/compare-files.js";
import { changedSaves, differingSaves, type SavesRun } from "../src/goal/save-proof.js";
import { harnessRoot } from "../src/harness-root.js";
import { SetupError } from "../src/host/setup-error.js";
import { addBlock } from "./block-fixtures.js";
import { scratch } from "./diagnosis-fixtures.js";

const ids = ["11111111-2222-3333-4444-555555555555", "AAAAAAAA-bbbb-cccc-dddd-eeeeeeeeeeee"] as const;
const save = (id: string, name = "Ann") =>
  `<character>\r\n<name>${name}</name>\r\n<guid>${id}</guid>\r\n<ref>${id}</ref>\r\n</character>`;

/** Compares two files with the block that this project has. */
async function compared(expected: string | Buffer, actual: string | Buffer, project?: string) {
  const folder = scratch("block-compare-");
  const pair = { name: "a", expected: join(folder, "expected"), actual: join(folder, "actual") };
  writeFileSync(pair.expected, expected);
  writeFileSync(pair.actual, actual);
  const compare = blockFilesComparer(harnessRoot, project ?? folder);
  return compare({ pairs: [pair], folder: join(folder, "runs") });
}

test("generated IDs, line endings and the encoding make no difference", async () => {
  const [one, two] = ids;
  deepEqual(await compared(save(one), save(two)), []);
  deepEqual(await compared(save(one), save(one).replaceAll("\r\n", "\n")), []);
  deepEqual(await compared(save(one), save(one.toUpperCase())), []);
  const wide = Buffer.from(`\ufeff${save(one)}`, "utf16le");
  deepEqual(await compared(wide, save(one)), []);
  deepEqual(await compared(wide.subarray(2), `\ufeff${save(one)}`), []);
});

test("one character, a line and a reference to another ID are differences", async () => {
  const [one, two] = ids;
  const [found] = await compared(save(one), save(two, "Anna"));
  equal(
    found!.text,
    "line 2, expected:\n<character>\n<name>Ann</name>\n<guid>id-1</guid>\n<ref>id-1</ref>\n</character>\n" +
      "but saved:\n<character>\n<name>Anna</name>\n<guid>id-1</guid>\n<ref>id-1</ref>\n</character>",
  );
  equal((await compared(save(one), save(one).replace(`<ref>${one}`, `<ref>${two}`))).length, 1);
  equal((await compared(save(one), save(one).replace("<name>Ann</name>\r\n", ""))).length, 1);
  equal((await compared(save(one), `${save(one)}\n`)).length, 1);
  equal((await compared(save(one), "")).length, 1);
});

/** A saves run with what each side saved for each character. */
function savesRun(files: Readonly<Record<string, { canonical?: string; candidate?: string }>>): SavesRun {
  const runFolder = scratch("block-saves-");
  for (const [name, sides] of Object.entries(files)) {
    for (const [side, text] of Object.entries(sides)) {
      const folder = join(runFolder, "characters", name, side);
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, "a.chum"), text);
    }
  }
  return { runFolder, cases: Object.keys(files).map((name) => ({ name, file: "a.chum" })) };
}

test("a file that is missing differs, and one that the original lacks stops the run", async () => {
  const project = scratch("block-saves-project-");
  const how = { compare: blockFilesComparer(harnessRoot, project), folder: join(project, "runs") };
  const run = savesRun({
    same: { canonical: "x", candidate: "x" },
    lost: { canonical: "x" },
    other: { canonical: "x", candidate: "y" },
  });
  const found = await differingSaves(run, how);
  deepEqual(found.map(({ name }) => name), ["lost", "other"]);
  equal(found[0]!.text, "the build saved no file");
  await rejects(differingSaves(savesRun({ a: { candidate: "x" } }), how), /released app saved no a\.chum/);

  // Against the accepted build: only what this step changed counts.
  const accepted = savesRun({ same: { candidate: "z" }, lost: {}, other: { candidate: "y" } });
  deepEqual(await changedSaves(run, accepted, ["lost", "other"], how), []);
  deepEqual(await changedSaves(run, accepted, ["same", "lost", "other"], how), ["same"]);
  const more = savesRun({ same: {}, lost: { candidate: "x" }, other: { candidate: "x" } });
  deepEqual(await changedSaves(run, more, ["same", "lost", "other"], how), ["same", "lost", "other"]);
  ok(readdirSync(how.folder).length >= 3);
});

test("a project's own block compares its files, and one that contradicts itself judges nothing", async () => {
  const project = scratch("block-compare-own-");
  addBlock(project, "own", "compare-files", "say({ output: { differing: [] } });");
  deepEqual(await compared("a", "b", project), []);

  const broken: readonly [string, RegExp][] = [
    ["say({});", /compared no files/],
    ['say({ output: { differing: [{ name: "a", text: "x" }] } });', /passed with 1 files/],
    ['say({ outcome: "failed", findings: [{ says: "x" }], output: { differing: [] } });', /failed with 0 files/],
    [
      'say({ outcome: "failed", findings: [{ says: "x" }], output: { differing: [{ name: "b", text: "x" }] } });',
      /names 'b', which is no pair/,
    ],
  ];
  for (const [text, message] of broken) {
    const other = scratch("block-compare-broken-");
    addBlock(other, "own", "compare-files", text);
    await rejects(compared("a", "a", other), (error: Error) => {
      ok(error instanceof SetupError);
      match(error.message, message);
      return true;
    });
  }
  addBlock(project, "second", "compare-files", "say({ output: { differing: [] } });");
  await rejects(compared("a", "a", project), /several blocks for compare-files: own, second/);
});

test("nothing to compare starts no block", async () => {
  const folder = join(scratch("block-compare-none-"), "runs");
  deepEqual(await blockFilesComparer(harnessRoot, folder)({ pairs: [], folder }), []);
  equal(existsSync(folder), false);
});
