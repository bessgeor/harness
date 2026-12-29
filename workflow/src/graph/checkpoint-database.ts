import Database from "better-sqlite3";
import { SqliteSaver } from "@langchain/langgraph-checkpoint-sqlite";
import { SetupError } from "../host/setup-error.js";

/**
 * How long a connection waits for another connection's write lock before an operation fails. The wait blocks the
 * process (the driver is synchronous), so it stays short; in WAL mode only writers wait for each other.
 */
export const checkpointBusyTimeoutMs = 10_000;

/**
 * A saver that stores a checkpoint only after the writes given to it before. LangGraph gives both without waiting in
 * between, and a channel that stores only what a step wrote (`DeltaChannel`) has its value in those writes: a process
 * killed after the checkpoint but before them would resume without them. A write that failed fails the checkpoint.
 */
class OrderedSqliteSaver extends SqliteSaver {
  private writes: Promise<void>[] = [];

  override putWrites(...args: Parameters<SqliteSaver["putWrites"]>): Promise<void> {
    const stored = super.putWrites(...args);
    this.writes.push(stored);
    return stored;
  }

  override async put(...args: Parameters<SqliteSaver["put"]>): ReturnType<SqliteSaver["put"]> {
    await Promise.all(this.writes.splice(0));
    return super.put(...args);
  }
}

/**
 * Opens the checkpoint database at `path` (or `:memory:`) as a saver. Every checkpoint database (loop, workflow,
 * discovery, tuning) is opened here, with the busy timeout set and in WAL mode from the moment it opens, so a reader
 * that opens it while a graph writes neither blocks the writer nor sees a partial write. A database that cannot be put
 * in WAL mode is a setup error.
 */
export function openCheckpointSaver(path: string): SqliteSaver {
  const database = new Database(path, { timeout: checkpointBusyTimeoutMs });
  try {
    database.pragma(`busy_timeout = ${checkpointBusyTimeoutMs}`);
    const mode = String(database.pragma("journal_mode = WAL", { simple: true })).toLowerCase();
    if (path !== ":memory:" && mode !== "wal") {
      throw new SetupError(`The checkpoint database ${path} cannot be put in WAL mode: its journal mode stays ${mode}.`);
    }
  } catch (error) {
    database.close();
    throw error;
  }
  return new OrderedSqliteSaver(database);
}
