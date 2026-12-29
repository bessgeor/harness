import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { z } from "zod";
import { processBranchGit } from "../git/branch-git.js";
import { SetupError } from "../host/setup-error.js";
import { readDocument } from "../steps/read-document.js";
import { BlockRequestSchema, type BlockRequest } from "./envelope.js";

/** Where the runs are kept in which a project's own block broke. */
export const brokenRuns = (project: string) => join(project, "out", "blocks", "broken");

const BrokenRunSchema = z.strictObject({
  schemaVersion: z.literal(1),
  block: z.string().min(1),
  /** The commit it worked on in a checkout of its own; null when that was another folder. */
  commit: z.string().nullable(),
  reason: z.string(),
});

export type BrokenRun = Omit<z.infer<typeof BrokenRunSchema>, "schemaVersion"> & {
  readonly folder: string;
  readonly request: BlockRequest;
};

/** The commit of a checkout made for the block, which is removed afterwards. */
function checkedOut({ project, work }: Omit<BlockRequest["folders"], "proof">): string | null {
  if (resolve(project) === resolve(work)) return null;
  try {
    return processBranchGit(work)(["rev-parse", "HEAD"]).trim();
  } catch (error) {
    if (error instanceof SetupError) return null;
    throw error;
  }
}

export function writeBrokenRun(
  folder: string,
  block: string,
  folders: Omit<BlockRequest["folders"], "proof">,
  reason: string,
): void {
  const kept = BrokenRunSchema.parse({
    schemaVersion: 1,
    block,
    commit: checkedOut(folders),
    reason,
  });
  writeFileSync(join(folder, "broken.json"), `${JSON.stringify(kept, null, 2)}\n`);
}

/** The line that names a broken run in a message, so that a log leads to it. */
export const brokenLine = (block: string, folder: string) =>
  `What the block '${block}' broke on is in ${folder}`;

/** The run that a log names last as the one a block broke in, or null. */
export function brokenRunIn(log: readonly string[]): BrokenRun | null {
  const named = log
    .map((line) => /What the block '[a-z0-9-]+' broke on is in (.+)$/.exec(line.trim())?.[1])
    .filter((folder) => folder !== undefined)
    .at(-1);
  if (named === undefined) return null;
  const { schemaVersion: _, ...run } = readDocument(join(named, "broken.json"), BrokenRunSchema);
  const request = readDocument(join(named, "request.json"), BlockRequestSchema);
  return { ...run, folder: named, request };
}
