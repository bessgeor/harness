import { Annotation, END, Send, START, StateGraph } from "@langchain/langgraph";
import type { PlannedCase } from "../src/cases/case-plan.js";
import type { WorkflowSteps } from "../src/graph/workflow-graph.js";
import { ThreadState, WorkflowState } from "../src/graph/workflow-state.js";
import type { StepContext, StepOutcome } from "../src/steps/step-outcome.js";

const byCase = () => Annotation<Record<string, StepOutcome>>({ reducer: (current, update) => ({ ...current, ...update }), default: () => ({}) });

/** The state as a thread stored it while every step stored the plan and the outcomes whole. */
export const OlderState = Annotation.Root({ ...WorkflowState.spec, plan: Annotation<PlannedCase[]>(), captures: byCase(), compares: byCase() });
export type OlderStateValue = typeof OlderState.State;

/** What `Send` gave a capture or a compare then: the whole state and the index of its case. */
export type OlderCaseTask = OlderStateValue & { readonly index: number };

export function olderContext(state: OlderStateValue): StepContext {
  if (state.fingerprints === null) throw new Error("The older graph ran without the thread's inputs.");
  return { threadId: state.threadId, options: state.options, fingerprints: state.fingerprints, mode: "run" };
}

/** The first two stages of the workflow graph, storing its thread as it did then, to test what the current graph does with such a thread. */
export function buildOlderStages(steps: WorkflowSteps) {
  const start = new StateGraph(OlderState)
    .addNode("build", async (state: OlderStateValue) => ({ fingerprints: await steps.build(state.options, true) }))
    .addEdge(START, "build")
    .addEdge("build", END);
  const capture = new StateGraph(OlderState)
    .addNode("route_cases", () => ({}))
    .addNode("capture", async (state: OlderCaseTask) => {
      const outcome = await steps.capture(olderContext(state), state.plan[state.index]!);
      return { captures: { [outcome.case]: outcome } };
    })
    .addNode("compare", async (state: OlderCaseTask) => {
      const outcome = await steps.compare(olderContext(state), state.captures[state.plan[state.index]!.name]!);
      return { compares: { [outcome.case]: outcome } };
    })
    .addEdge(START, "route_cases")
    .addEdge("capture", "route_cases")
    .addEdge("compare", "route_cases")
    .addConditionalEdges("route_cases", (state: OlderStateValue) => {
      const uncaptured = state.plan.findIndex((item) => state.captures[item.name] === undefined);
      const sends: Send[] = state.plan.flatMap((item, index) => (state.captures[item.name] !== undefined && state.compares[item.name] === undefined ? [new Send("compare", { ...state, index })] : []));
      return uncaptured < 0 ? sends : [...sends, new Send("capture", { ...state, index: uncaptured })];
    }, ["capture", "compare"]);
  return new StateGraph(ThreadState)
    .addNode("start", start.compile())
    .addNode("capture", capture.compile())
    .addEdge(START, "start")
    .addEdge("start", "capture")
    .addEdge("capture", END);
}
