import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { GoalFile, SourceGoal } from "../goal/goal-file.js";
import { GuardSchema, ownGuards } from "../goal/guards.js";
import { sha256Text } from "../steps/fingerprint.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";

const text = z.string().min(1);

/** What the harness found for a goal, in its records of it. */
export const FoundGuardsSchema = z.strictObject({
  schemaVersion: z.literal(1),
  /** The goal's text, intent and decisions that they were found for. */
  of: z.string().regex(/^[0-9a-f]{64}$/),
  guards: z.array(GuardSchema).min(1),
  /** What each guard that counts was at then, by its name. */
  today: z.record(z.string(), z.number()),
  /** What was broken in a copy to see that each guard notices it, by its name. */
  noticed: z.record(z.string(), text),
  /** What is left without a guard, and why. */
  open: z.array(z.strictObject({ about: text, reason: text })),
  cheats: z.array(text),
});
export type FoundGuards = z.infer<typeof FoundGuardsSchema>;

/** Stands for the goal's text, intent and decisions that guards are found for. */
export const guardsOf = (goal: SourceGoal, intent: string, decisions: string): string =>
  sha256Text(JSON.stringify([goal, intent, decisions]));

const path = (records: string) => join(records, "guards.json");

export const foundGuards = (records: string): FoundGuards | null =>
  existsSync(path(records)) ? readDocument(path(records), FoundGuardsSchema) : null;

export const keepFoundGuards = (records: string, found: FoundGuards): void =>
  writeDocument(path(records), FoundGuardsSchema.parse(found));

/**
 * Keeps the guards that a goal had when a line of its intent is corrected: the line says what the
 * code does today, and that is what they were tried on.
 */
export function carryGuards(
  records: string,
  goal: SourceGoal,
  before: { readonly intent: string; readonly decisions: string },
  now: { readonly intent: string; readonly decisions: string },
): void {
  const found = foundGuards(records);
  if (found?.of !== guardsOf(goal, before.intent, before.decisions)) return;
  keepFoundGuards(records, { ...found, of: guardsOf(goal, now.intent, now.decisions) });
}

/** The goal with what a person wrote into its file, and nothing that was found. */
export function ownGoal(goal: SourceGoal): SourceGoal {
  const { cheats: _, guards, ...rest } = goal;
  const own = ownGuards(guards);
  return own.length === 0 ? rest : { ...rest, guards: own };
}

/** The goal with the guards that were found for it, in place of any found before. */
export function withFoundGuards(goal: SourceGoal, found: FoundGuards | null): SourceGoal {
  const own = ownGoal(goal);
  if (found === null) return own;
  return { ...own, guards: [...(own.guards ?? []), ...found.guards], cheats: found.cheats };
}

/** The same for any goal, by the harness's folder of records for each. */
export const guardedBy =
  (goals: string) =>
  <Goal extends GoalFile>(goal: Goal): Goal | SourceGoal =>
    goal.step === "develop" && goal.engine !== undefined
      ? withFoundGuards(goal, foundGuards(join(goals, goal.name)))
      : goal;

const times = {
  task: "with every task",
  wave: "with what a round of tasks makes together",
  finish: "at the goal's end",
};

/** The guards as a person reads them. */
export function guardsText({ guards, today, noticed, open, cheats }: FoundGuards): string {
  return [
    "No change may make these worse. Programs check them:",
    ...guards.map(({ name, about, why, check, taken }) => {
      const how =
        "test" in check
          ? `the test ${check.test}`
          : `${check.block} counts ${check.number}, ${today[name]} today, ${check.better} is better`;
      return `- ${about} What could harm it: ${why} (${how}; ${times[taken]}; it noticed this in a trial: ${noticed[name]})`;
    }),
    ...(open.length === 0 ? [] : ["", "Left without a guard:"]),
    ...open.map(({ about, reason }) => `- ${about} ${reason}`),
    ...(cheats.length === 0 ? [] : ["", "Ways to cheat, which reviewers look for:"]),
    ...cheats.map((says) => `- ${says}`),
  ].join("\n");
}
