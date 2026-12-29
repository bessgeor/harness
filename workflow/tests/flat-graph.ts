import { END, Send, START, StateGraph } from "@langchain/langgraph";
import type { WorkflowSteps } from "../src/graph/workflow-graph.js";
import { OlderState, olderContext, type OlderCaseTask, type OlderStateValue } from "./older-state.js";

/**
 * The capture part of the workflow graph before it had stages: build → route_cases → capture and compare → … →
 * triage → inventory, every node in the thread's own namespace. Its threads are used to test what the staged graph
 * does with a thread checkpointed that way.
 */
export function buildFlatGraph(steps: WorkflowSteps) {
  return new StateGraph(OlderState)
    .addNode("build", async (state: OlderStateValue) => ({ fingerprints: await steps.build(state.options, true) }))
    .addNode("route_cases", () => ({}))
    .addNode("capture", async (state: OlderCaseTask) => {
      const outcome = await steps.capture(olderContext(state), state.plan[state.index]!);
      return { captures: { [outcome.case]: outcome } };
    })
    .addNode("compare", async (state: OlderCaseTask) => {
      const outcome = await steps.compare(olderContext(state), state.captures[state.plan[state.index]!.name]!);
      return { compares: { [outcome.case]: outcome } };
    })
    .addNode("triage", async (state: OlderStateValue) => ({
      triageSummary: await steps.triage({ threadId: state.threadId, plan: state.plan, captures: state.captures, compares: state.compares }, undefined as never),
    }))
    .addNode("inventory", async (state: OlderStateValue) => ({
      inventorySummary: await steps.inventory({ threadId: state.threadId, plan: state.plan, captures: state.captures, candidateSource: state.fingerprints!.candidateSource }),
    }))
    .addEdge(START, "build")
    .addEdge("build", "route_cases")
    .addEdge("capture", "route_cases")
    .addEdge("compare", "route_cases")
    .addConditionalEdges("route_cases", (state: OlderStateValue) => {
      const sends = state.plan.flatMap((item, index): Send[] => {
        if (state.captures[item.name] === undefined) return [new Send("capture", { ...state, index })];
        return state.compares[item.name] === undefined ? [new Send("compare", { ...state, index })] : [];
      }).slice(0, 1);
      return sends.length > 0 ? sends : "triage";
    }, ["capture", "compare", "triage"])
    .addEdge("triage", "inventory")
    .addEdge("inventory", END);
}
