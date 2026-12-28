import { z } from "zod";
import { guardsNow, guardText, harmText, type Harm, type MeasuredGuard } from "./guards.js";
import {
  goalText,
  inUnit,
  isWithin,
  measure,
  numberError,
  numberShape,
  rowsNeeded,
  text,
  type Row,
} from "./measure.js";

/**
 * How it shows that what a finding asks for has helped: how often the problem itself comes up,
 * worked out by code over the runs or tasks, today and again over those that come later.
 */
export const SuccessSchema = z.strictObject({
  /** What is counted, in plain words. */
  counted: text,
  ...numberShape,
  /** Null when no field shows it: what is made for the finding then brings the code that counts. */
  field: text.nullable(),
  target: z.number(),
  /** Why this number moves when the problem is gone, and not for another reason. */
  why: text,
});
export type Success = z.infer<typeof SuccessSchema>;

/** A success that a field of the table shows. */
type Shown = Success & { readonly field: string };
export const isShown = <T extends Success>(success: T): success is T & { field: string } =>
  success.field !== null;

/** The measure as it is stored, with what the program worked out when the finding was made. */
export const MeasuredSuccessSchema = SuccessSchema.extend({
  /** Null while no code counts it. */
  today: z.number().nullable(),
  /** Over how many later runs or tasks the target has to be reached. */
  over: z.number().int().positive(),
});
export type MeasuredSuccess = z.infer<typeof MeasuredSuccessSchema>;

const reaches = (value: number, { better, target }: Success): boolean =>
  isWithin(value, better, target);

/** Effort says that something got cheaper or faster, not that a problem is gone. */
const efforts: readonly string[] = ["costUsd", "minutes", "outputTokens"];
/** Free text of a model: a change of its words would pass for a change of the work. */
const freeTexts: readonly string[] = ["reason", "summary"];

function shownErrors(success: Shown, rows: readonly Row[], shown: readonly Row[]): string[] {
  const { number, field, target } = success;
  const last = field.split(".").at(-1)!;
  if (efforts.includes(last))
    return [`${field} is effort, not the problem; count what causes it, or let a guard watch it`];
  if (freeTexts.includes(last)) return [`${field} is free text, which counts nothing for sure`];
  const error = numberError(success, rows);
  if (error !== null) return [error];
  if (number === "share" && (target < 0 || target > 100))
    return ["the target of a share is a percentage from 0 to 100"];
  const today = measure(rows, success)!;
  const there = measure(shown, success);
  if (there === null) return [`its field ${field} holds no numbers there`];
  if (reaches(today, success)) return [`its target ${target} is reached today, at ${today}`];
  if (reaches(there, success))
    return [`the ones it names reach its target ${target}, at ${there}, so it misses the problem`];
  return [];
}

/** Why a measure cannot be taken; empty when it can. `shown` are the rows that show the problem. */
export function successErrors(
  success: Success,
  rows: readonly Row[],
  shown: readonly Row[],
): string[] {
  if (isShown(success)) return shownErrors(success, rows, shown);
  const { number, test, value } = success;
  return number === "mean" && test === null && value === null
    ? []
    : ["without a field its number is a mean, with no test and no value"];
}

/** The measure with today's number over the rows of the table. */
export const measured = <T extends Success>(success: T, rows: readonly Row[]) => ({
  ...success,
  today: isShown(success) ? measure(rows, success) : null,
  over: rowsNeeded(rows),
});

/** The field that holds what a count found in a run or task. */
const countField = "count";
const asCounts = (values: readonly (number | null)[]): Row[] =>
  values.map((value) => ({ [countField]: value }));

/** What the code that counts a problem found in the runs or tasks of the retro, and later. */
export type Counted = {
  readonly before: readonly (number | null)[];
  readonly later: readonly (number | null)[];
};

/** Where a finding stands whose problem is counted by code of its own; null without that code. */
export function countedNow(
  success: MeasuredSuccess,
  counted: Counted | null,
  guards: readonly MeasuredGuard[],
  laterOf: (about: string) => readonly Row[],
): SuccessNow {
  if (counted === null) return { state: "not counted" };
  const byCount = { ...success, field: countField };
  const before = measure(asCounts(counted.before), byCount);
  // Code that finds no problem where there was one proves nothing by finding none later.
  if (before === null || reaches(before, success)) return { state: "unproven", value: before };
  return successNow(byCount, asCounts(counted.later), guards, laterOf);
}

/** Whether a finding's target is reached by now, without harm. */
export type SuccessNow =
  /** No code counts the problem yet. */
  | { readonly state: "not counted" }
  /** The code that counts it does not find it in the runs or tasks that showed it. */
  | { readonly state: "unproven"; readonly value: number | null }
  | {
      readonly state: "waiting";
      readonly have: number;
      readonly over: number;
      /** What a guard waits for, when the target itself is reached. */
      readonly about?: string;
    }
  | {
      readonly state: "reached" | "not reached";
      readonly value: number;
      /** The guards that are broken. */
      readonly harm?: readonly Harm[];
    };

/**
 * Where a finding stands, by the rows of what came after its retro, the oldest first; `laterOf`
 * gives those of what a guard is about.
 */
export function successNow(
  success: MeasuredSuccess & Shown,
  later: readonly Row[],
  guards: readonly MeasuredGuard[],
  laterOf: (about: string) => readonly Row[],
): SuccessNow {
  const { over } = success;
  const usable = later.filter((row) => measure([row], success) !== null);
  if (usable.length < over) return { state: "waiting", have: usable.length, over };
  const value = measure(usable.slice(-over), success)!;
  const { harm, waiting } = guardsNow(guards, laterOf);
  if (harm.length > 0) return { state: "not reached", value, harm };
  if (!reaches(value, success)) return { state: "not reached", value };
  return waiting === null ? { state: "reached", value } : { state: "waiting", ...waiting };
}

/** What is counted, where it stood and has to be, and what must not get worse, in words. */
export function successText(success: MeasuredSuccess, guards: readonly MeasuredGuard[]): string {
  const { counted, today, target, better } = success;
  const side = better === "lower" ? "at most" : "at least";
  const goal =
    isShown(success) && today !== null
      ? goalText({ ...success, today }, "target", target)
      : `counted by code that its change brings, target ${side} ${target} each`;
  const all = [`${counted} (${goal})`, ...guards.map((guard) => `no harm to ${guardText(guard)}`)];
  return all.join("; ");
}

export function successNowText(now: SuccessNow, success: MeasuredSuccess): string {
  if (now.state === "not counted") return "no code counts it yet";
  if (now.state === "unproven")
    return `its count finds ${now.value ?? "nothing"} where the problem was, so it proves nothing`;
  if (now.state === "waiting") {
    const { have, over, about } = now;
    const what = about === undefined ? "waits for later work" : `reached, waits for later ${about}`;
    return `${what}, ${have} of ${over}`;
  }
  const harm = (now.harm ?? []).map((one) => `harm to ${harmText(one)}`);
  return [`${now.state}, ${inUnit(now.value, success)} now`, ...harm].join("; ");
}
