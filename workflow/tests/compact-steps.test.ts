import { deepStrictEqual, equal, ok, rejects } from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { compactSteps } from "../src/graph/compact-steps.js";
import { openCheckpointSaver } from "../src/graph/checkpoint-database.js";
import type { WorkflowSteps } from "../src/graph/workflow-graph.js";
import { buildOlderStages } from "./older-state.js";
import { names, savedConfig, Steps, threadInput, workflow } from "./saved-steps-fixtures.js";

/** A file with a finished round, one this version stopped and one the older version stopped, both in the capture of the fifth of eight cases. */
async function savedRounds() {
  const folder = mkdtempSync(join(tmpdir(), "workflow-compact-"));
  const path = join(folder, "checkpoints.sqlite");
  const cases = names(8);
  const saver = openCheckpointSaver(path);
  await workflow(new Steps(), saver).invoke(threadInput(cases, "wf-done"), savedConfig("wf-done"));
  const stopped = { "wf-stopped": new Steps(), "wf-older": new Steps() };
  for (const steps of Object.values(stopped)) steps.failing = "capture case-4";
  await rejects(workflow(stopped["wf-stopped"], saver).invoke(threadInput(cases, "wf-stopped"), savedConfig("wf-stopped")), /stopped/);
  await rejects(buildOlderStages(stopped["wf-older"] as unknown as WorkflowSteps).compile({ checkpointer: saver }).invoke(threadInput(cases, "wf-older"), savedConfig("wf-older")), /stopped/);
  saver.db.close();
  const lines: string[] = [];
  return { folder, path, cases, stopped, lines, compact: (write: boolean) => compactSteps({ path, write, stamp: "1", log: (line) => lines.push(line) }) };
}

test("without --write the file of saved steps is listed and left as it is", async () => {
  const { folder, path, compact, lines } = await savedRounds();
  const before = readFileSync(path);
  await compact(false);
  ok(before.equals(readFileSync(path)));
  ok(!readdirSync(folder).some((name) => /compact|before/.test(name)), readdirSync(folder).join(", "));
  ok(lines.some((line) => /^wf-done: finished, \d+ saved steps, 1 of them stay$/.test(line)), lines.join("\n"));
});

test("the compact file holds a finished thread's end and what a stopped one resumes from, and the old file stays", async () => {
  const { path, cases, stopped, compact, lines } = await savedRounds();
  const size = statSync(path).size;
  const old = readFileSync(path);
  await compact(true);
  ok(statSync(path).size < size / 2, lines.join("\n"));
  ok(old.equals(readFileSync(`${path}.before-1`)));

  const saver = openCheckpointSaver(path);
  const done = await workflow(new Steps(), saver).getState(savedConfig("wf-done"));
  deepStrictEqual([done.next, Object.keys(done.values.compares), done.values.outcomePath], [[], cases, "outcome.json"]);
  for (const [thread, steps] of Object.entries(stopped)) {
    steps.failing = null;
    const final = await workflow(steps, saver).invoke(null, savedConfig(thread));
    deepStrictEqual([...steps.calls].sort(), cases.flatMap((name) => [`capture ${name}`, `compare ${name}`]).sort(), thread);
    equal(final.outcomePath, "outcome.json");
  }
  saver.db.close();
});

test("a file that another process has open is not touched", async () => {
  const { path, compact } = await savedRounds();
  const other = openCheckpointSaver(path);
  await other.getTuple(savedConfig("wf-done"));
  await rejects(compact(true), /Stop the loop and the dashboard first; nothing was changed/);
  other.db.close();
  ok(existsSync(path) && !existsSync(`${path}.before-1`));
});
