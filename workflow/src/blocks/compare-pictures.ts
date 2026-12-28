import { z } from "zod";
import { fingerprintFiles, sha256Lines } from "../steps/fingerprint.js";
import { SetupError } from "../host/setup-error.js";
import { ownBlockFor, type ProgramBlock } from "./block-lists.js";
import { freshFolder, runBlock } from "./run-block.js";

export type ComparePicturesRequest = {
  /** The run's folder: the pictures of both sides, `results.json` and `coverage.json`. */
  readonly run: string;
  /** Whether to read the text in the places that differ, and the language data for it. */
  readonly readText: boolean;
  readonly textData: string | null;
  /** Keeps the runs of the block. */
  readonly folder: string;
  readonly signal?: AbortSignal;
};

const OutputSchema = z.strictObject({
  status: z.enum(["clear", "differences", "analysis-failures"]),
});
export type PicturesStatus = z.infer<typeof OutputSchema>["status"];

/** Analyzes the pictures of a run into its `compare/` folder and says what the report says. */
export type PicturesComparer = (request: ComparePicturesRequest) => Promise<PicturesStatus>;

const pictureBlock = (harness: string, project: string): ProgramBlock =>
  ownBlockFor(harness, project, "compare-pictures", "pictures");

/** What identifies the block that compares pictures here: its entry in the list and its files. */
export async function picturesBlockSha256(harness: string, project: string): Promise<string> {
  const { name, command, folder, files } = pictureBlock(harness, project);
  return sha256Lines([name, ...command, await fingerprintFiles(folder, files)]);
}

/**
 * Compares pictures with the block that the project or its packs list for `compare-pictures`, or
 * else with the harness's own.
 */
export function blockPicturesComparer(harness: string, project: string): PicturesComparer {
  return async ({ run, readText, textData, folder, signal }) => {
    const block = pictureBlock(harness, project);
    const answer = await runBlock(
      block,
      {
        place: "compare-pictures",
        folders: { project, work: project },
        input: { run, readText, textData },
      },
      freshFolder(folder, block.name),
      signal === undefined ? {} : { signal },
    );
    const output = OutputSchema.safeParse(answer.output);
    if (!output.success)
      throw new SetupError(
        `The block '${block.name}' compared no pictures: ${z.prettifyError(output.error)}`,
      );
    const { status } = output.data;
    if ((status === "clear") !== (answer.outcome === "passed"))
      throw new SetupError(`The block '${block.name}' ${answer.outcome} with '${status}'.`);
    return status;
  };
}
