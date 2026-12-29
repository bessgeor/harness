import { parsePatch } from "../evals/benchmark.js";
import type { Patch } from "../repair/patch.js";
import type { BrokenBlock } from "./block-prompts.js";
import { effectTexts, shown, type SelfChange } from "./self-publication.js";
import { brokenLine, maximumLines } from "./self-scope.js";

/** Every rule that the repair of a block breaks; empty when it may be reviewed. */
export function blockProblems(
  patch: Patch,
  files: readonly string[],
  names: readonly string[],
): string[] {
  const broken = patch.others.map((path) => `${path} is no plain file`);
  if (patch.files.length === 0) broken.push("the change repairs nothing");
  for (const { path, change, binary } of patch.files) {
    if (!files.includes(path)) broken.push(`${path} is no file of the block`);
    else if (change !== "modified") broken.push(`${path}: a repair may not add or delete it`);
    if (binary) broken.push(`${path} holds a NUL byte`);
  }
  const lines = patch.added + patch.removed;
  if (lines > maximumLines.repair)
    broken.push(`${lines} lines changed, more than ${maximumLines.repair}`);
  const added = parsePatch(patch.text).flatMap(({ path, hunks }) =>
    hunks.flatMap((hunk) => hunk.added.map((line) => brokenLine(path, line, names) ?? [])),
  );
  return [...broken, ...added.flat()];
}

/** The text of the pull request, whose first line names the repair. */
export function describeBlockChange(
  change: SelfChange,
  { block, isJudging }: BrokenBlock,
  names: readonly string[],
): string {
  const { plan, repairId, summary, models, reviews } = change;
  const revised = reviews.length - 1;
  return [
    `<!-- parity-loop-self: ${repairId} -->`,
    ...(isJudging
      ? [
          `**PROPOSAL, not merged by the loop. The block \`${block.name}\` broke, which judges the loop's work on this project. The loop wrote this change and leaves it to a person to merge or close it. Nobody edited the change by hand.**`,
          "", "## Effect on the block's judgment", "",
          `The loop says it is **${effectTexts[plan.effect ?? "more_forgiving"]}**. That is its own word, so check it against the diff.`,
        ]
      : [
          `**The block \`${block.name}\` broke, a program of this project that judges nothing. The loop repaired it, opened this pull request and merges it once CI passes. Nobody edited the change by hand.**`,
        ]),
    "", "## Cause", "", shown(plan.cause, names),
    "", "## Change", "", shown(summary, names),
    "", "## Who did what", "", "| Step | Model |", "|---|---|",
    ...models.map(({ step, model }) => `| ${step} | ${model ?? "default"} |`),
    "", "## Verification", "",
    "- On the request that it broke on, the block still breaks as it was, and answers with this change.",
    `- A reviewer approved it${revised === 0 ? "" : ` after ${revised} ${revised === 1 ? "revision" : "revisions"}`}.`,
    "- The change touches the block's own files only.",
    "", `Repair \`${repairId}\`.`, "",
  ].join("\n");
}
