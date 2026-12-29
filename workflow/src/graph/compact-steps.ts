import { existsSync, renameSync, rmSync, statSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import Database from "better-sqlite3";
import { SqliteSaver } from "@langchain/langgraph-checkpoint-sqlite";
import { SetupError } from "../host/setup-error.js";
import { inertGraphs } from "../loop-driver/graph-structure.js";
import { checkpointBusyTimeoutMs, openCheckpointSaver } from "./checkpoint-database.js";
import { graphEnded } from "./graph-ended.js";
import { deltaChannels } from "./workflow-state.js";

type Row = { readonly thread: string; readonly namespace: string; readonly id: string };
type ThreadPlan = { readonly thread: string; readonly finished: boolean; readonly steps: number; readonly keep: readonly Row[] };

const configOf = ({ thread, namespace, id }: Row) => ({ configurable: { thread_id: thread, checkpoint_ns: namespace, checkpoint_id: id } });
const graphOver = (checkpointer: SqliteSaver) => inertGraphs.workflow().compile({ checkpointer });
const gigabytes = (bytes: number) => `${(bytes / 1e9).toFixed(2)} GB`;

/** The delta channels a checkpoint has a value of that it does not hold itself. */
async function leftOut(saver: SqliteSaver, row: Row): Promise<{ missing: string[]; parent: Row | null }> {
  const tuple = await saver.getTuple(configOf(row));
  if (tuple === undefined) return { missing: [], parent: null };
  const { channel_versions: versions, channel_values: values, v } = tuple.checkpoint;
  if (v < 4) throw new SetupError(`Thread ${row.thread} has a checkpoint of format ${v}, which this command does not know.`);
  const parent = tuple.parentConfig?.configurable?.["checkpoint_id"] as string | undefined;
  return { missing: deltaChannels.filter((name) => name in versions && !(name in values)), parent: parent === undefined ? null : { ...row, id: parent } };
}

/** The checkpoint and those before it that a read of it needs: back to where every channel it leaves out was stored whole. */
async function chain(saver: SqliteSaver, last: Row): Promise<Row[]> {
  const rows = [last];
  let { missing, parent } = await leftOut(saver, last);
  while (missing.length > 0 && parent !== null) {
    const next: Awaited<ReturnType<typeof leftOut>> = await leftOut(saver, parent);
    rows.push(parent);
    missing = missing.filter((name) => next.missing.includes(name));
    parent = next.parent;
  }
  return rows;
}

/**
 * What stays of each thread: of a finished one its last checkpoint, which holds its final state; of any other what a
 * resume reads, the last checkpoint of the thread and of each of its stages.
 */
async function planThreads(saver: SqliteSaver): Promise<ThreadPlan[]> {
  const lasts = saver.db.prepare(`SELECT thread_id AS thread, checkpoint_ns AS namespace, MAX(checkpoint_id) AS id, COUNT(*) AS steps
    FROM checkpoints GROUP BY thread_id, checkpoint_ns`).all() as (Row & { steps: number })[];
  const threads = new Map<string, (Row & { steps: number })[]>();
  for (const { thread, namespace, id, steps } of lasts) threads.set(thread, [...(threads.get(thread) ?? []), { thread, namespace, id, steps }]);
  const graph = graphOver(saver);
  const plans: ThreadPlan[] = [];
  for (const [thread, rows] of threads) {
    const finished = graphEnded(await graph.getState({ configurable: { thread_id: thread } }));
    const own = rows.filter((row) => !finished || row.namespace === "").map(({ namespace, id }) => ({ thread, namespace, id }));
    const keep = (await Promise.all(own.map((row) => chain(saver, row)))).flat();
    plans.push({ thread, finished, steps: rows.reduce((sum, row) => sum + row.steps, 0), keep });
  }
  return plans;
}

/** Everything a resume, the loop and the dashboard read of a thread. */
async function readThread(saver: SqliteSaver, { thread, keep }: ThreadPlan): Promise<unknown> {
  const state = await graphOver(saver).getState({ configurable: { thread_id: thread } }, { subgraphs: true });
  const last = new Map([...keep].reverse().map((row) => [row.namespace, row]));
  const tuples = await Promise.all([...last.values()].map(async (row) => [
    await saver.getTuple(configOf(row)), await saver.getDeltaChannelHistory({ config: configOf(row), channels: (await leftOut(saver, row)).missing }),
  ]));
  return { values: state.values, next: state.next, tasks: state.tasks, tuples };
}

function openOld(path: string): SqliteSaver {
  if (!existsSync(path)) throw new SetupError(`There is no file of saved steps: ${path} does not exist.`);
  return new SqliteSaver(new Database(path, { readonly: true, fileMustExist: true, timeout: checkpointBusyTimeoutMs }));
}

/** Folds a write-ahead log into the file. SQLite removes the log with the last connection, so one that is left belongs to another process. */
function settle(path: string): void {
  const database = new Database(path, { timeout: checkpointBusyTimeoutMs });
  database.pragma("wal_checkpoint(TRUNCATE)");
  database.close();
  if (existsSync(`${path}-wal`)) throw new SetupError(`Another process has ${path} open. Stop the loop and the dashboard first; nothing was changed.`);
}

/** Renames the file; Windows refuses it while another process has the file open. */
function rename(from: string, to: string): void {
  try {
    renameSync(from, to);
  } catch (error) {
    throw new SetupError(`${from} cannot be renamed (${(error as Error).message}). Stop the loop and the dashboard first; nothing was changed.`);
  }
}

export type CompactOptions = { readonly path: string; readonly write: boolean; readonly stamp: string; readonly log: (line: string) => void };

/**
 * Lists what the file of saved steps holds and what of it is still read. With `write` it also puts that in a new file,
 * reads both and compares, and swaps them. The old file stays beside the new one under another name: this
 * never deletes it.
 */
export async function compactSteps({ path, write, stamp, log }: CompactOptions): Promise<void> {
  const compact = `${path}.compact`;
  const before = `${path}.before-${stamp}`;
  if (write && existsSync(before)) throw new SetupError(`${before} exists already.`);
  if (write && existsSync(path)) settle(path);
  const old = openOld(path);
  const version = () => old.db.pragma("data_version", { simple: true });
  const read = version();
  try {
    const plans = await planThreads(old);
    for (const { thread, finished, steps, keep } of plans) log(`${thread}: ${finished ? "finished" : "not finished"}, ${steps} saved steps, ${keep.length} of them stay`);
    const total = (count: (plan: ThreadPlan) => number) => plans.reduce((sum, plan) => sum + count(plan), 0);
    log(`${path} is ${gigabytes(statSync(path).size)}: ${plans.length} threads, ${total((plan) => plan.steps)} saved steps, ${total((plan) => plan.keep.length)} of them stay.`);
    if (!write) {
      log("Nothing was changed. With --write what stays goes into a new file; the old one is kept beside it.");
      return;
    }
    for (const leftover of [compact, `${compact}-wal`, `${compact}-shm`]) rmSync(leftover, { force: true });
    const fresh = openCheckpointSaver(compact);
    try {
      // The saver creates its tables with its first operation.
      await fresh.getTuple({ configurable: { thread_id: "" } });
      fresh.db.prepare("ATTACH DATABASE ? AS old").run(path);
      const copies = ["checkpoints", "writes"].map((table) => fresh.db.prepare(`INSERT OR IGNORE INTO main.${table} SELECT * FROM old.${table} WHERE thread_id = ? AND checkpoint_ns = ? AND checkpoint_id = ?`));
      fresh.db.transaction(() => {
        for (const row of plans.flatMap((plan) => plan.keep)) for (const copy of copies) copy.run(row.thread, row.namespace, row.id);
      })();
      fresh.db.exec("DETACH DATABASE old");
      for (const plan of plans) {
        if (!isDeepStrictEqual(await readThread(old, plan), await readThread(fresh, plan))) throw new Error(`Thread ${plan.thread} reads differently from ${compact}; ${path} was not changed.`);
      }
      if (version() !== read) throw new SetupError(`Another process wrote to ${path} meanwhile. Stop it first; nothing was changed.`);
    } finally {
      fresh.db.close();
    }
  } finally {
    old.db.close();
  }
  settle(path);
  rename(path, before);
  renameSync(compact, path);
  log(`${path} is now ${gigabytes(statSync(path).size)}. Every thread reads the same from it as before.`);
  log(`The old file is ${before}. Deleting it frees ${gigabytes(statSync(before).size)} and cannot be undone.`);
}
