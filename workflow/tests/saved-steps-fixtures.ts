import { InMemoryStore } from "@langchain/langgraph";
import type { SqliteSaver } from "@langchain/langgraph-checkpoint-sqlite";
import type { PlannedCase } from "../src/cases/case-plan.js";
import { recursionLimit } from "../src/graph/run-workflow.js";
import { buildWorkflowGraph, type LoopSteps, type TriageInput, type WorkflowSteps } from "../src/graph/workflow-graph.js";
import type { WorkflowStateValue } from "../src/graph/workflow-state.js";
import type { StepOutcome } from "../src/steps/step-outcome.js";
import { noGoal } from "./goal-fixtures.js";
import { noDiscovery } from "./thread-discovery-fixtures.js";

/** The configuration a thread runs with. */
export const savedConfig = (threadId: string) => ({ configurable: { thread_id: threadId }, recursionLimit, durability: "sync" as const });

/** Steps that pass every case; `failing` names the capture or compare that fails. */
export class Steps {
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

export function workflow(steps: Steps, checkpointer: SqliteSaver) {
  const loop = { conclude: () => ({ document: { outcome: "verified_for_scope" }, path: "outcome.json" }) } as unknown as LoopSteps;
  return buildWorkflowGraph(steps as unknown as WorkflowSteps, off, off, off, loop, noDiscovery, noGoal).compile({ checkpointer, store: new InMemoryStore() });
}

export const names = (count: number) => Array.from({ length: count }, (_, index) => `case-${index}`);

export function threadInput(cases: readonly string[], threadId: string): WorkflowStateValue {
  return {
    threadId, options: { only: null, diagnosis: false, repair: null, widening: false }, plan: cases.map((name) => ({
      name, characterFile: `${name}.chum`, fixturePath: `${name}.chum`, mode: "build", actions: [], startupDelaySeconds: 0, settleMilliseconds: 0, captureFilter: null,
    })), pendingCaseIndexes: [], fingerprints: null, captures: {}, compares: {}, triageSummary: null, retakeSummary: null, inventorySummary: null, clusters: {}, agentMilliseconds: 0, diagnosisCheck: null,
    diagnosisPath: null, repairs: {}, repairPath: null, widenings: {}, earlierWidenings: [], accepted: null, wideningPath: null, threadDiscovery: null, goalWork: null, goalPath: null,
    startedUtc: null, base: { branch: "main", commit: "c0ffee" }, outcome: null, outcomePath: null,
  } as unknown as WorkflowStateValue;
}
