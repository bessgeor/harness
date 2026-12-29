import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { WrongLineSchema, type WrongLine } from "../goal/goal-schemas.js";
import { sha256Text } from "../steps/fingerprint.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";
import type { EngineRecords } from "./engine-records.js";

const DecidedTextSchema = z.strictObject({ intent: z.string(), decisions: z.string() });
type DecidedText = z.infer<typeof DecidedTextSchema>;

/** A line that a person approved and the code speaks against, in the records of its goal. */
const FoundWrongSchema = WrongLineSchema.extend({
  schemaVersion: z.literal(1),
  /** Who met it, such as `task T001`. */
  foundBy: z.string().min(1),
  /** The approved plan that it stopped, by path from the project's folder; empty without one. */
  plan: z.record(z.string(), z.string()),
  /**
   * `open` until a job looked at it. Then the line is `corrected`, for the person who approved it,
   * or it `stands`, since the job found that the line is right.
   */
  outcome: z.enum(["open", "corrected", "stands"]),
  /** What the person had approved before the correction; null without one. */
  before: DecidedTextSchema.nullable(),
  /** The thread and step that went on after the correction; null while none did. */
  takenBy: z.string().nullable(),
});
export type FoundWrong = z.infer<typeof FoundWrongSchema>;

const path = (records: string) => join(records, "wrong-line.json");

const read = (records: string): FoundWrong | null =>
  existsSync(path(records)) ? readDocument(path(records), FoundWrongSchema) : null;

const write = (records: string, found: FoundWrong): void =>
  writeDocument(path(records), FoundWrongSchema.parse(found));

/** Keeps a line that was found wrong, with the plan that waits for its correction. */
export function keepWrongLine(
  records: string,
  { line, code, instead }: WrongLine,
  foundBy: string,
  plan: EngineRecords,
): void {
  write(records, {
    schemaVersion: 1,
    foundBy,
    line,
    code,
    instead,
    plan: { ...plan },
    outcome: "open",
    before: null,
    takenBy: null,
  });
}

/** The line that no job looked at yet, or null. */
export function openWrongLine(records: string): FoundWrong | null {
  const found = read(records);
  return found?.outcome === "open" ? found : null;
}

/** Tells one correction from every other one of the same goal. */
export const correctionId = ({ line, code, instead }: WrongLine, before: DecidedText): string =>
  sha256Text(JSON.stringify([line, code, instead, before.intent, before.decisions])).slice(0, 12);

export const lineStands = (records: string, found: FoundWrong): void =>
  write(records, { ...found, outcome: "stands" });

/** Keeps that the line was corrected, with what the person had approved until then. */
export function lineCorrected(
  records: string,
  found: FoundWrong,
  { intent, decisions }: DecidedText,
): void {
  write(records, { ...found, outcome: "corrected", before: { intent, decisions } });
}

/** What a person sees of a correction: why, and every line that is not as they approved it. */
export const CorrectedSchema = z.strictObject({
  foundBy: z.string(),
  code: z.string(),
  was: z.array(z.string()),
  now: z.array(z.string()),
});
export type Corrected = z.infer<typeof CorrectedSchema>;

/** The lines of `text` that `other` has not, each as often as it is there more. */
function onlyIn(text: string, other: string): string[] {
  const left = new Map<string, number>();
  for (const line of other.split("\n")) left.set(line, (left.get(line) ?? 0) + 1);
  return text.split("\n").filter((line) => {
    const more = left.get(line) ?? 0;
    left.set(line, more - 1);
    return more <= 0 && line.trim() !== "";
  });
}

const correctionOf = (found: FoundWrong, now: DecidedText): Corrected | null => {
  const { before, foundBy, code, outcome } = found;
  if (outcome !== "corrected" || before === null) return null;
  return {
    foundBy,
    code,
    was: [...onlyIn(before.intent, now.intent), ...onlyIn(before.decisions, now.decisions)],
    now: [...onlyIn(now.intent, before.intent), ...onlyIn(now.decisions, before.decisions)],
  };
};

/** The correction that no work went on with yet, for the person who has to agree to it; or null. */
export function shownCorrection(records: string, now: DecidedText): Corrected | null {
  const found = read(records);
  return found === null || found.takenBy !== null ? null : correctionOf(found, now);
}

const listed = (lines: readonly string[]) => lines.map((line) => `  ${line.trim()}`);

/** A correction as a person reads it. */
export const correctedText = ({ foundBy, code, was, now }: Corrected): string =>
  [
    "You approved this goal. Work on it stopped, since a line of it does not fit the code of today.",
    `Found by ${foundBy}: ${code}`,
    "These lines are gone:",
    ...listed(was),
    "These stand in their place:",
    ...listed(now),
    "Every other line of the intent and the decisions is as you approved it.\n",
  ].join("\n");

/** A plan from before a correction, and what the correction was. */
export type KeptPlan = { readonly files: EngineRecords; readonly corrected: Corrected };

/**
 * The plan that a wrong line stopped, for the first `step` after the person agreed to the
 * correction; null for every later one. A step gets it again when it runs again.
 */
export function takeKeptPlan(records: string, step: string, now: DecidedText): KeptPlan | null {
  const found = read(records);
  const corrected = found === null ? null : correctionOf(found, now);
  if (found === null || corrected === null) return null;
  if (found.takenBy !== null && found.takenBy !== step) return null;
  if (found.takenBy === null) write(records, { ...found, takenBy: step });
  return Object.keys(found.plan).length === 0 ? null : { files: found.plan, corrected };
}
