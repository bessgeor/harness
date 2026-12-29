import type { LangGraphRunnableConfig } from "@langchain/langgraph";

/** The key under which LangGraph gives a task's configuration the function that reads its graph's channels. */
const readKey = "__pregel_read";

/**
 * The state of the graph a task runs in, as it was when the task's super-step began. LangGraph stores what `Send` gives a
 * task twice, with the task and with the checkpoint, so a `Send` names only what its task works on, and the task's node
 * reads the state here. A task an older version stored holds a copy of that state, which is the same.
 */
export function taskState<State>(channels: Readonly<Record<string, unknown>>, config: LangGraphRunnableConfig): State {
  const read: unknown = config.configurable?.[readKey];
  if (typeof read !== "function") throw new Error("A task's node ran without the state of its graph.");
  return (read as (names: string[]) => State)(Object.keys(channels));
}
