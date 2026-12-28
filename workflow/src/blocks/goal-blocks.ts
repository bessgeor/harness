import { z } from "zod";
import { SetupError } from "../host/setup-error.js";
import { blockFor, blocksFolder, coreBlocks, type Block, type ProgramBlock } from "./block-lists.js";
import type { BlockPlace } from "./envelope.js";

/** The places of a goal, each of which judges its work. */
export const goalPlaces = ["build-task", "check-task", "close-wave", "finish"] as const;
export type GoalPlace = (typeof goalPlaces)[number] & BlockPlace;

const names = z
  .array(z.string().min(1))
  .refine((given) => new Set(given).size === given.length, "a place names a block twice");

/** The blocks a goal's file names for its places. A place it leaves out has the standard ones. */
export const GoalBlocksSchema = z.strictObject({
  "build-task": names.optional(),
  "check-task": names.optional(),
  "close-wave": names.optional(),
  finish: names.optional(),
});
export type GoalBlocks = z.infer<typeof GoalBlocksSchema>;

type NamingGoal = {
  readonly name: string;
  readonly areas: readonly string[];
  readonly blocks?: GoalBlocks | undefined;
  readonly measure: { readonly tool: string };
};

/** The blocks of the harness that every goal has at this place. */
const standardBlocks = (place: GoalPlace) =>
  coreBlocks.filter(({ isKept, places }) => isKept && places.includes(place));

function programsAt(
  goal: NamingGoal,
  place: GoalPlace,
  blocks: ReadonlyMap<string, Block>,
): ProgramBlock[] {
  const named = goal.blocks?.[place];
  if (named === undefined) return [];
  const missing = standardBlocks(place).filter(({ name }) => !named.includes(name));
  if (missing.length > 0) {
    const left = missing.map(({ name }) => `'${name}'`).join(", ");
    throw new SetupError(
      `The goal ${goal.name} names blocks for ${place} without ${left}, which no goal can do without.`,
    );
  }
  const programs = named
    .map((name) => blockFor(blocks, name, place))
    .filter((block): block is ProgramBlock => block.home !== "core");
  if (place === "build-task" && programs.length > 0)
    throw new SetupError(
      `The goal ${goal.name} names '${programs[0]!.name}' for build-task, where only the ` +
        "harness's own block can work.",
    );
  return programs;
}

/**
 * The blocks of packs and of the project that run at each place of a goal beside the standard ones.
 * A name that is unknown or for another place, a place whose standard block is left out, and steps
 * that could change the blocks that judge or measure them are setup errors. `read` is only asked
 * when the goal names blocks, or is measured by one.
 */
export function goalPrograms(
  goal: NamingGoal,
  read: () => ReadonlyMap<string, Block>,
): Readonly<Record<GoalPlace, readonly ProgramBlock[]>> {
  // The harness has a check of a compiled library of its own, which no list has to name.
  const isOwnMeasure = goal.measure.tool !== "model-closure";
  const blocks: ReadonlyMap<string, Block> =
    goal.blocks === undefined && !isOwnMeasure ? new Map() : read();
  if (isOwnMeasure) blockFor(blocks, goal.measure.tool, "measure");
  const at = (place: GoalPlace) => programsAt(goal, place, blocks);
  const programs = {
    "build-task": at("build-task"),
    "check-task": at("check-task"),
    "close-wave": at("close-wave"),
    finish: at("finish"),
  };
  const reached = goal.areas.find(
    (area) => area.startsWith(blocksFolder) || blocksFolder.startsWith(area),
  );
  const hasPrograms = isOwnMeasure || Object.values(programs).some((given) => given.length > 0);
  if (reached !== undefined && hasPrograms)
    throw new SetupError(
      `The goal ${goal.name} names blocks, and its steps may change them: ${reached} is one of its areas.`,
    );
  return programs;
}
