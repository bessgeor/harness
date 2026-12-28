import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { PlannedCase } from "../cases/case-plan.js";
import { SetupError } from "../host/setup-error.js";
import { sha256Lines } from "../steps/fingerprint.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";

const StoredSchema = z.strictObject({
  /** By signature: the entry of the capture runner's cache, and when a case last had it. */
  stored: z.record(z.string(), z.strictObject({ entry: z.string(), seenUtc: z.string() })),
});
type Stored = z.infer<typeof StoredSchema>["stored"];

const EntrySchema = z.object({ keyLines: z.array(z.string()) });

const listFile = "stored.json";

/** How long pictures of another environment are kept; GitHub brings an update out over some days. */
const keptMilliseconds = 14 * 24 * 60 * 60_000;

/** What decides how the original's pictures of a case look, beside the pictures themselves. */
export function signature(
  item: PlannedCase,
  fixtureSha256: string,
  conditions: readonly string[],
): string {
  return sha256Lines([
    `case:${item.name}`,
    `mode:${item.mode}`,
    `actions:${JSON.stringify(item.actions)}`,
    `timing:${item.startupDelaySeconds}/${item.settleMilliseconds}`,
    `fixture:${fixtureSha256}`,
    ...conditions,
  ]);
}

/**
 * The stored pictures of the original: a cache folder of the capture runner, and a list that says
 * which cases it holds. A case gets in only when two takes of it showed the same.
 */
export class Originals {
  private readonly stored: Stored;

  constructor(readonly folder: string) {
    mkdirSync(folder, { recursive: true });
    const list = join(folder, listFile);
    this.stored = existsSync(list) ? Originals.read(list) : {};
  }

  /** A list of another version of this program counts as none: its pictures are taken anew. */
  private static read(list: string): Stored {
    const read = StoredSchema.safeParse(JSON.parse(readFileSync(list, "utf8")));
    return read.success ? { ...read.data.stored } : {};
  }

  has(key: string): boolean {
    const entry = this.stored[key]?.entry;
    return entry !== undefined && existsSync(join(this.folder, entry));
  }

  /** Takes over the cache entries of the cases in `alike`, by name, from a run's own cache. */
  take(cache: string, alike: ReadonlyMap<string, string>, now: Date): string[] {
    const taken: string[] = [];
    for (const entry of readdirSync(cache)) {
      const { keyLines } = readDocument(join(cache, entry, "entry.json"), EntrySchema);
      const name = keyLines.find((line) => line.startsWith("case:"))?.slice("case:".length);
      if (name === undefined) throw new SetupError(`${entry} names no case.`);
      const key = alike.get(name);
      if (key === undefined) continue;
      const target = join(this.folder, entry);
      if (!existsSync(target)) renameSync(join(cache, entry), target);
      this.stored[key] = { entry, seenUtc: now.toISOString() };
      taken.push(name);
    }
    return taken;
  }

  /** Adds what another machine stored. */
  merge(other: Originals): void {
    for (const [key, item] of Object.entries(other.stored)) {
      const target = join(this.folder, item.entry);
      if (!existsSync(target)) cpSync(join(other.folder, item.entry), target, { recursive: true });
      this.stored[key] = item;
    }
  }

  /** Removes what no case has had for some days, and writes the list. */
  save(current: ReadonlySet<string>, now: Date): void {
    for (const [key, { entry, seenUtc }] of Object.entries(this.stored)) {
      const isCurrent = current.has(key);
      if (isCurrent) this.stored[key] = { entry, seenUtc: now.toISOString() };
      const isOld = now.getTime() - Date.parse(seenUtc) > keptMilliseconds;
      if ((isOld && !isCurrent) || !existsSync(join(this.folder, entry)))
        delete this.stored[key];
    }
    const entries = new Set(Object.values(this.stored).map((item) => item.entry));
    for (const item of readdirSync(this.folder, { withFileTypes: true })) {
      if (item.isDirectory() && !entries.has(item.name))
        rmSync(join(this.folder, item.name), { recursive: true });
    }
    writeDocument(join(this.folder, listFile), { stored: this.stored });
  }

  get size(): number {
    return Object.keys(this.stored).length;
  }
}

/** The part of the cases that is one machine's: every case is one's alone, long ones spread. */
export function shareOf<T>(items: readonly T[], machine: number, machines: number): T[] {
  return items.filter((_, index) => index % machines === machine);
}
