import { deepStrictEqual, equal, ok, rejects } from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { InMemoryStore, MemorySaver } from "@langchain/langgraph";
import type { SqliteSaver } from "@langchain/langgraph-checkpoint-sqlite";
import type { PlannedCase } from "../src/cases/case-plan.js";
import { openCheckpointSaver } from "../src/graph/checkpoint-database.js";
import { recursionLimit } from "../src/graph/run-workflow.js";
import { buildWorkflowGraph, type LoopSteps, type TriageInput, type WorkflowSteps } from "../src/graph/workflow-graph.js";
import type { WorkflowStateValue } from "../src/graph/workflow-state.js";
import type { StepOutcome } from "../src/steps/step-outcome.js";
import { challengeAnswer, diagnosisHarness, FakeAgents, hypothesisAnswer, twoClusters, type JobCall, type Reply } from "./diagnosis-harness.js";
import { discoveryHarness, fixtureCase, threadOf } from "./discovery-harness.js";
import { buildOlderStages } from "./older-state.js";
import { FakeRepairHost, patchedReply, repairedSource } from "./repair-fixtures.js";
import { noDiscovery } from "./thread-discovery-fixtures.js";
import { noGoal } from "./goal-fixtures.js";
import { FakeWideningHost } from "./widening-fixtures.js";

const threadId = "wf-saved";
const config = { configurable: { thread_id: threadId }, recursionLimit, durability: "sync" as const };

/** Steps that pass every case; `failing` names the capture or compare that fails. */
class Steps {
  readonly captureLanes = 1;
  readonly calls: string[] = [];
  readonly triaged: { plan: string[]; captures: string[]; compares: string[] }[] = [];
  failing: string | null = null;

  private outcome(step: "capture" | "compare", name: string): StepOutcome {
    if (this.failing === `${step} ${name}`) throw new Error(`${step} ${name} stopped`);
    this.calls.push(`${step} ${name}`);
    return { case: name, status: 0, runFolder: `runs/${name}`, key: "k".repeat(64), reusedFrom: null };
  }

  build = async () => ({ candidateSource: "source" });
  capture = async (_context: unknown, item: PlannedCase) => this.outcome("capture", item.name);
  compare = async (_context: unknown, captured: StepOutcome) => this.outcome("compare", captured.case);
  triage = async (input: TriageInput) => {
    this.triaged.push({ plan: input.plan.map(({ name }) => name), captures: Object.keys(input.captures), compares: Object.keys(input.compares) });
    return { path: "triage.json", discrepancies: 0, clusters: 0, newClusters: 0, otherFindings: 0 };
  };
  inventory = async () => ({ folder: "inventory" });
}

const off = new Proxy({}, { get: (_target, name) => () => Promise.reject(new Error(`${String(name)} is off`)) }) as never;

function workflow(steps: Steps, checkpointer: SqliteSaver) {
  const loop = { conclude: () => ({ document: { outcome: "verified_for_scope" }, path: "outcome.json" }) } as unknown as LoopSteps;
  return buildWorkflowGraph(steps as unknown as WorkflowSteps, off, off, off, loop, noDiscovery, noGoal).compile({ checkpointer, store: new InMemoryStore() });
}

const names = (count: number) => Array.from({ length: count }, (_, index) => `case-${index}`);

function threadInput(cases: readonly string[]): WorkflowStateValue {
  return {
    threadId, options: { only: null, diagnosis: false, repair: null, widening: false }, plan: cases.map((name) => ({
      name, characterFile: `${name}.chum`, fixturePath: `${name}.chum`, mode: "build", actions: [], startupDelaySeconds: 0, settleMilliseconds: 0, captureFilter: null,
    })), pendingCaseIndexes: [], fingerprints: null, captures: {}, compares: {}, triageSummary: null, retakeSummary: null, inventorySummary: null, clusters: {}, agentMilliseconds: 0, diagnosisCheck: null,
    diagnosisPath: null, repairs: {}, repairPath: null, widenings: {}, earlierWidenings: [], accepted: null, wideningPath: null, threadDiscovery: null, goalWork: null, goalPath: null,
    startedUtc: null, base: { branch: "main", commit: "c0ffee" }, outcome: null, outcomePath: null,
  } as unknown as WorkflowStateValue;
}

/** The bytes a whole round of `count` cases leaves in its checkpoint database. */
async function savedBytes(count: number): Promise<number> {
  const saver = openCheckpointSaver(":memory:");
  await workflow(new Steps(), saver).invoke(threadInput(names(count)), config);
  const bytes = saver.db.prepare(`SELECT (SELECT SUM(LENGTH(checkpoint) + LENGTH(metadata)) FROM checkpoints) + (SELECT SUM(LENGTH(value)) FROM writes)`).pluck().get() as number;
  saver.db.close();
  return bytes;
}

test("what a round saves grows with its cases, not with their square", async () => {
  const [small, middle, large] = [await savedBytes(40), await savedBytes(80), await savedBytes(160)];
  // Twice the cases add twice as much when the growth is linear, and four times as much when it is quadratic.
  const growth = (large - middle) / (middle - small);
  ok(growth < 2.3, `40, 80 and 160 cases save ${small}, ${middle} and ${large} bytes: the second doubling adds ${growth.toFixed(2)} times what the first added`);
});

test("a task is saved with what it works on, not with the state of its thread", async () => {
  const agents = new FakeAgents((call: JobCall): Reply => {
    if (call.kind === "repair") return patchedReply({ "Chummer/frmCreate.cs": repairedSource })(call);
    return { answer: call.kind === "challenge" ? challengeAnswer() : hypothesisAnswer() };
  });
  const checkpointer = new MemorySaver();
  const run = diagnosisHarness({
    spots: [twoClusters[0]!], agents, checkpointer, repair: { deadlineMinutes: 60, host: (root) => new FakeRepairHost(root) },
    widening: { host: (root, captures) => new FakeWideningHost(root, captures), extraCases: ["gamma"] },
  });
  equal(await run.start(), 1, run.lines.join("\n"));
  const saved = new Map<string, string[]>();
  for await (const { pendingWrites } of checkpointer.list({ configurable: { thread_id: run.threadId() } })) {
    for (const [, channel, value] of pendingWrites ?? []) {
      if (channel !== "__pregel_tasks") continue;
      const { node, args } = value as { node: string; args: object };
      saved.set(node, Object.keys(args).sort());
    }
  }
  deepStrictEqual(Object.fromEntries([...saved].sort()), {
    capture: ["case", "index"], challenge: ["clusterId", "variant"], compare: ["case", "index"], hypothesize: ["clusterId", "variant"], promote: ["clusterId"], repair: ["clusterId"], widen: ["clusterId"],
  });
});

test("a discovery saves a scenario job with its target, not with the state of its thread", async () => {
  const run = await discoveryHarness((job) => (job.kind === "rank"
    ? { answer: { rankings: [
      { targetId: "frmCreate/tabRanks", score: 0.9, feasibility: "feasible", case: fixtureCase, reason: "It shows the tab." },
      { targetId: "frmCreate.tabAllPages#selection", score: 0.5, feasibility: "uncertain", case: null, reason: "Two captures." },
    ] } }
    : { answer: { outcome: "infeasible", reason: "Nothing reaches it.", plan: null } }));
  await run.run({ targets: 1 });
  const saved: unknown[] = [];
  for await (const { pendingWrites } of (run.graph.checkpointer as MemorySaver).list({ configurable: { thread_id: threadOf(run.lines) } })) {
    for (const [, channel, value] of pendingWrites ?? []) if (channel === "__pregel_tasks") saved.push((value as { args: unknown }).args);
  }
  ok(saved.length > 0, run.lines.join("\n"));
  for (const args of saved) deepStrictEqual(args, { targetId: "frmCreate/tabRanks" });
});

const everyStep = (cases: readonly string[]) => cases.flatMap((name) => [`capture ${name}`, `compare ${name}`]).sort();

for (const stop of ["capture case-3", "compare case-2"]) {
  for (const [version, start] of [["this", workflow], ["the older", (steps: Steps, checkpointer: SqliteSaver) => buildOlderStages(steps as unknown as WorkflowSteps).compile({ checkpointer })]] as const) {
    test(`a round that ${version} version saved up to ${stop} goes on there in a new process`, async () => {
      const path = join(mkdtempSync(join(tmpdir(), "workflow-saved-")), "checkpoints.sqlite");
      const cases = names(6);
      const steps = new Steps();
      steps.failing = stop;
      const first = openCheckpointSaver(path);
      await rejects((start(steps, first) as ReturnType<typeof workflow>).invoke(threadInput(cases), config), /stopped/);
      first.db.close();
      ok(steps.calls.length > 3 && !steps.calls.includes(stop), steps.calls.join(", "));

      steps.failing = null;
      const second = openCheckpointSaver(path);
      const final = await workflow(steps, second).invoke(null, config);
      second.db.close();
      deepStrictEqual([...steps.calls].sort(), everyStep(cases), "every step ran once over both processes");
      deepStrictEqual(steps.triaged, [{ plan: cases, captures: cases, compares: cases }]);
      deepStrictEqual([final.plan.length, Object.keys(final.captures).length, Object.keys(final.compares).length], [6, 6, 6]);
      equal(final.outcomePath, "outcome.json");
    });
  }
}

test("a checkpoint is saved after the writes given before it, and not at all when one of them failed", async () => {
  const saver = openCheckpointSaver(":memory:");
  const dumps = saver.serde.dumpsTyped.bind(saver.serde);
  let broken = false;
  saver.serde.dumpsTyped = async (value: unknown) => {
    if (value === "slow") await new Promise((resolve) => setTimeout(resolve, 30));
    if (value === "slow" && broken) throw new Error("the disk is full");
    return dumps(value);
  };
  const checkpoint = (id: string) => ({ v: 4, id, ts: "2026-12-29T00:00:00Z", channel_values: {}, channel_versions: {}, versions_seen: {} });
  const at = (id: string) => ({ configurable: { thread_id: threadId, checkpoint_ns: "", checkpoint_id: id } });
  const metadata = { source: "loop" as const, step: 1, parents: {} };
  const rows = (table: "checkpoints" | "writes") => saver.db.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get();
  const writes = saver.putWrites(at("1"), [["captures", "slow"]], "task-1");
  await saver.put(at("1"), checkpoint("2"), metadata);
  equal(rows("writes"), 1);
  await writes;

  broken = true;
  const failed = rejects(saver.putWrites(at("2"), [["captures", "slow"]], "task-2"), /disk is full/);
  await rejects(saver.put(at("2"), checkpoint("3"), metadata), /disk is full/);
  await failed;
  deepStrictEqual([rows("checkpoints"), rows("writes")], [1, 1]);
  saver.db.close();
});
