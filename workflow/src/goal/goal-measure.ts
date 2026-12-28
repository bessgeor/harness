import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { measureBlock } from "../blocks/block-lists.js";
import { freshFolder, runBlock } from "../blocks/run-block.js";
import { SetupError } from "../host/setup-error.js";
import type { SourceGoal } from "./goal-file.js";
import { ClosureReportSchema, type ClosureReport } from "./model-assessment.js";

export type MeasureRequest = {
  readonly harness: string;
  readonly project: string;
  readonly goal: SourceGoal;
  /** The built app's folder, with the goal's library in it. */
  readonly app: string;
  /** Where the report goes; the runs of the block are kept beside it. */
  readonly output: string;
  readonly signal?: AbortSignal;
};

/**
 * Has the block that the goal's measure names read the built app. A string says why the build
 * cannot be measured, such as a missing root type.
 */
export async function measureGoal(request: MeasureRequest): Promise<ClosureReport | string> {
  const { harness, project, goal, app, output, signal } = request;
  const block = measureBlock(harness, project, goal.measure.tool);
  const folder = freshFolder(`${output}-runs`, block.name);
  const answer = await runBlock(
    block,
    {
      place: "measure",
      folders: { project, work: project },
      goal: { name: goal.name, sentences: goal.statements.map(({ says }) => says) },
      input: { app, measure: goal.measure },
    },
    folder,
    signal === undefined ? {} : { signal },
  );
  if (answer.output === undefined) {
    if (answer.outcome === "failed") return answer.findings.map(({ says }) => says).join("\n");
    throw new SetupError(`The block '${block.name}' passed without a report.`);
  }
  const report = ClosureReportSchema.safeParse(answer.output);
  const [proof] = answer.proof;
  if (!report.success || proof === undefined)
    throw new SetupError(`The block '${block.name}' gave no report of a library as its proof.`);
  mkdirSync(dirname(output), { recursive: true });
  copyFileSync(join(folder, "proof", proof), output);
  return report.data;
}
