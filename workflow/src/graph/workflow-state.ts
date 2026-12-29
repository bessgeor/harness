import { Annotation, DeltaChannel, type LangGraphRunnableConfig, type LastValue } from "@langchain/langgraph";
import type { PlannedCase } from "../cases/case-plan.js";
import type { CheckResult } from "../diagnosis/check.js";
import { mergeClusters, type ClusterDiagnosis, type ClusterUpdate } from "../diagnosis/cluster-diagnosis.js";
import type { GoalFile } from "../goal/goal-file.js";
import type { GoalState } from "../goal/goal-state.js";
import type { RunOptions } from "../options/run-options.js";
import { mergeRepairs, type ClusterRepair, type RepairUpdate } from "../repair/cluster-repair.js";
import type { OutcomeDocument } from "../loop/outcome.js";
import type { InventorySummary } from "../inventory/inventory-service.js";
import type { ThreadDiscovery } from "../discovery/thread-discovery.js";
import type { HeadBranch } from "../git/integration.js";
import type { InputFingerprints } from "../steps/input-fingerprints.js";
import type { StepOutcome } from "../steps/step-outcome.js";
import type { RetakeSummary } from "../triage/retake.js";
import { mergeWidenings, type AcceptedState, type ClusterWidening, type WideningUpdate } from "../widening/cluster-widening.js";
import { taskState } from "./task-state.js";

/** What triage reports back to the graph; the full result is in its `triage.json`. */
export type TriageSummary = {
  readonly path: string;
  readonly discrepancies: number;
  readonly clusters: number;
  readonly newClusters: number;
  readonly otherFindings: number;
};

/**
 * The channels below that grow with the planned cases are `DeltaChannel`s: a step stores only what it wrote to them, and
 * the value is put together again from the writes. As a plain channel each is stored whole after every step, and a stage
 * takes some steps per case, so a round's checkpoints grow with the square of its cases. A thread stored that way
 * is read as it is: the whole value it has is where its writes go on from. `getState` of the thread leaves the three out
 * of an unfinished stage's values (LangGraph 1.4 rebuilds them only for the graph that holds the checkpointer); a run has them.
 */
type Outcomes = Record<string, StepOutcome>;
const mergeOutcomes = (current: Outcomes, updates: Outcomes[]): Outcomes => Object.assign({}, current, ...updates) as Outcomes;
const byCase = () => new DeltaChannel<Outcomes, Outcomes>(mergeOutcomes, { initialValueFactory: () => ({}) });

const latestPlan = (current: PlannedCase[], updates: PlannedCase[][]): PlannedCase[] => updates.at(-1) ?? current;
const planChannel = () => new DeltaChannel<PlannedCase[], PlannedCase[]>(latestPlan);

/** The checkpointed state of one workflow thread. */
export const WorkflowState = Annotation.Root({
  threadId: Annotation<string>(),
  options: Annotation<RunOptions>(),
  plan: planChannel,
  /** Case indexes currently queued for capture or compare inside the capture stage. */
  pendingCaseIndexes: Annotation<number[], number[]>({
    reducer: (_current, update) => update,
    default: () => [],
  }),
  fingerprints: Annotation<InputFingerprints | null>(),
  captures: byCase,
  compares: byCase,
  triageSummary: Annotation<TriageSummary | null>(),
  /** What the retake after triage dropped; null when none ran, absent in a thread stored before it existed. */
  retakeSummary: Annotation<RetakeSummary | null>(),
  /** The inventory's totals and folder, once the inventory after triage ran; absent in a thread stored before it existed. */
  inventorySummary: Annotation<InventorySummary | null>(),
  /** Each triage cluster's diagnosis, by cluster ID; job nodes update the clusters they ran. */
  clusters: Annotation<Record<string, ClusterDiagnosis>, Record<string, ClusterUpdate>>({
    reducer: mergeClusters,
    default: () => ({}),
  }),
  /** Model time of the thread's finished jobs, in milliseconds; quota waits are never added. */
  agentMilliseconds: Annotation<number>({
    reducer: (current, update) => current + update,
    default: () => 0,
  }),
  /** The batched check run and each checked cluster's outcome, once it ran. */
  diagnosisCheck: Annotation<CheckResult | null>(),
  /** The thread's `diagnosis.json`, once diagnosis finished. */
  diagnosisPath: Annotation<string | null>(),
  /** Each confirmed cluster's repair, by cluster ID; repair nodes update the clusters they ran. */
  repairs: Annotation<Record<string, ClusterRepair>, Record<string, RepairUpdate>>({
    reducer: mergeRepairs,
    default: () => ({}),
  }),
  /** The thread's `repair.json`, once repair finished. */
  repairPath: Annotation<string | null>(),
  /** Each passed repair attempt's widening, by cluster ID; widening nodes update the cluster they ran, and a next attempt removes its cluster's. */
  widenings: Annotation<Record<string, ClusterWidening>, Record<string, WideningUpdate | null>>({
    reducer: mergeWidenings,
    default: () => ({}),
  }),
  /** Rejected widenings of clusters that got a next attempt, in the order they were replaced. */
  earlierWidenings: Annotation<ClusterWidening[]>({
    reducer: (current, update) => [...current, ...update],
    default: () => [],
  }),
  /** The source accepted so far, which the next widening starts from; null until widening starts or when nothing is widened. */
  accepted: Annotation<AcceptedState | null>(),
  /** The thread's `widening.json`, once widening finished. */
  wideningPath: Annotation<string | null>(),
  /** Where the thread's work on its goal stands; null until the goal stage ran, absent in a thread stored before it existed. */
  goalWork: Annotation<GoalState<GoalFile> | null>(),
  /** The thread's `goal.json`, once the goal stage finished. */
  goalPath: Annotation<string | null>(),
  /** The thread's discovery, once it ran; null when the thread did not discover, absent in a thread stored before discovery ran in threads. */
  threadDiscovery: Annotation<ThreadDiscovery | null>(),
  /** When the thread started; absent in a thread stored before it was recorded. */
  startedUtc: Annotation<string | null>(),
  /** The branch the repository's HEAD named when the thread started (null when detached) and its commit; absent in a thread stored before it was recorded. */
  base: Annotation<HeadBranch>(),
  /** The thread's outcome and its `outcome.json`, once it concluded. */
  outcome: Annotation<OutcomeDocument | null>(),
  outcomePath: Annotation<string | null>(),
});

/** The channels whose value a checkpoint may leave to the writes of the steps before it. */
export const deltaChannels: readonly string[] = Object.entries(WorkflowState.spec as Record<string, unknown>).flatMap(([name, channel]) => {
  const built: unknown = typeof channel === "function" ? (channel as () => unknown)() : channel;
  return built instanceof DeltaChannel ? [name] : [];
});

export type WorkflowStateValue = typeof WorkflowState.State;
export type WorkflowStateUpdate = typeof WorkflowState.Update;

/**
 * The same state as the workflow graph holds it. A stage merges its nodes' writes through the reducers of
 * `WorkflowState` and returns the whole state when it ends; the workflow graph takes that as the thread's state, since
 * one stage runs at a time, so totals and lists are not counted twice and a removed widening stays removed.
 */
export const ThreadState = Annotation.Root(
  Object.fromEntries(Object.keys(WorkflowState.spec).map((key) => [key, Annotation()])) as { [K in keyof WorkflowStateValue]: LastValue<WorkflowStateValue[K]> },
);

/** The payload `Send` gives the capture and compare nodes: their case, by its index in the plan and its name. A node reads the state with `taskState`. */
export type CaseTask = { readonly index: number; readonly case: string };

/** The payload `Send` gives a diagnosis job node, a repair node or a widening node: the cluster it works on. A node reads the state with `taskState`. */
export type ClusterTask = { readonly clusterId: string };

/** The thread's state with what `Send` gave the task. */
export type InState<Task> = WorkflowStateValue & Task;

/** The state a task's node works on: its stage's, and what `Send` gave it. */
export function inState<Task>(task: Task, config: LangGraphRunnableConfig): InState<Task> {
  return { ...taskState<WorkflowStateValue>(WorkflowState.spec, config), ...task };
}
