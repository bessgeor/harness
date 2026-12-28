import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import type { BlockRequest } from "../blocks/envelope.js";
import { measureBlock } from "../blocks/block-lists.js";
import { freshFolder, runBlock } from "../blocks/run-block.js";
import { SetupError } from "../host/setup-error.js";
import { isModelMeasure, type SourceGoal } from "./goal-file.js";
import { ClosureReportSchema, UsesReportSchema, type MeasureReport } from "./model-assessment.js";

export type MeasureRequest = {
  readonly harness: string;
  readonly project: string;
  readonly goal: SourceGoal;
  /** The built app's folder, with the goal's library in it. */
  readonly app: string;
  /** The folder of the source it was built from; the project's where the block reads only the app. */
  readonly source: string;
  /** Where the report goes; the runs of the block are kept beside it. */
  readonly output: string;
  readonly signal?: AbortSignal;
};

/** The values as JSON has them, without fields that are not set. */
const withoutGaps = (value: unknown) => JSON.parse(JSON.stringify(value)) as NonNullable<BlockRequest["input"]>;

/**
 * Has the block that the goal's measure names read the built app. A string says why the build
 * cannot be measured, such as a missing root type.
 */
export async function measureGoal(request: MeasureRequest): Promise<MeasureReport | string> {
  const { harness, project, goal, app, source, output, signal } = request;
  const block = measureBlock(harness, project, goal.measure.tool);
  const folder = freshFolder(`${output}-runs`, block.name);
  const answer = await runBlock(
    block,
    {
      place: "measure",
      folders: { project, work: source },
      goal: { name: goal.name, sentences: goal.statements.map(({ says }) => says) },
      input: { app, measure: withoutGaps(goal.measure) },
    },
    folder,
    signal === undefined ? {} : { signal },
  );
  if (answer.output === undefined) {
    if (answer.outcome === "failed") return answer.findings.map(({ says }) => says).join("\n");
    throw new SetupError(`The block '${block.name}' passed without a report.`);
  }
  mkdirSync(dirname(output), { recursive: true });
  if (!isModelMeasure(goal.measure)) {
    const uses = UsesReportSchema.safeParse(answer.output);
    if (!uses.success)
      throw new SetupError(
        `The block '${block.name}' gave no report of uses: ${z.prettifyError(uses.error)}`,
      );
    const left = uses.data.uses.length;
    if ((left === 0) !== (answer.outcome === "passed"))
      throw new SetupError(`The block '${block.name}' ${answer.outcome} with ${left} uses left.`);
    writeFileSync(output, `${JSON.stringify(uses.data, null, 2)}\n`);
    return uses.data;
  }
  const report = ClosureReportSchema.safeParse(answer.output);
  const [proof] = answer.proof;
  if (!report.success || proof === undefined)
    throw new SetupError(`The block '${block.name}' gave no report of a library as its proof.`);
  copyFileSync(join(folder, "proof", proof), output);
  return report.data;
}
