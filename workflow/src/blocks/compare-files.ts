import { z } from "zod";
import { SetupError } from "../host/setup-error.js";
import { ownBlockFor } from "./block-lists.js";
import { freshFolder, runBlock } from "./run-block.js";

/** Two files that should say the same, by a name that no other pair of the request has. */
export type FilePair = {
  readonly name: string;
  readonly expected: string;
  readonly actual: string;
};

export type CompareFilesRequest = {
  readonly pairs: readonly FilePair[];
  /** Keeps the runs of the block. */
  readonly folder: string;
  readonly signal?: AbortSignal;
};

/** A pair that differs, and what to show the developer. */
export type FileDifference = { readonly name: string; readonly text: string };

export type FilesComparer = (request: CompareFilesRequest) => Promise<readonly FileDifference[]>;

const OutputSchema = z.strictObject({
  differing: z.array(z.strictObject({ name: z.string(), text: z.string().min(1) })),
});

/**
 * Compares files with the block that the project or its packs list for `compare-files`, or else
 * with the harness's own. An answer that contradicts itself is a setup error, never "the same".
 */
export function blockFilesComparer(harness: string, project: string): FilesComparer {
  return async ({ pairs, folder, signal }) => {
    if (pairs.length === 0) return [];
    const block = ownBlockFor(harness, project, "compare-files", "files");
    const answer = await runBlock(
      block,
      {
        place: "compare-files",
        folders: { project, work: project },
        input: { pairs: pairs.map(({ name, expected, actual }) => ({ name, expected, actual })) },
      },
      freshFolder(folder, block.name),
      signal === undefined ? {} : { signal },
    );
    const output = OutputSchema.safeParse(answer.output);
    if (!output.success)
      throw new SetupError(
        `The block '${block.name}' compared no files: ${z.prettifyError(output.error)}`,
      );
    const { differing } = output.data;
    const asked = new Set(pairs.map(({ name }) => name));
    const unknown = differing.find(({ name }) => !asked.has(name));
    if (unknown !== undefined)
      throw new SetupError(`The block '${block.name}' names '${unknown.name}', which is no pair.`);
    if ((differing.length === 0) !== (answer.outcome === "passed"))
      throw new SetupError(
        `The block '${block.name}' ${answer.outcome} with ${differing.length} files that differ.`,
      );
    return differing;
  };
}
