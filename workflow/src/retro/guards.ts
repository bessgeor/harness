import { z } from "zod";
import {
  amountsOf,
  fewestRows,
  goalText,
  inDigits,
  inUnit,
  isWithin,
  measure,
  numberError,
  numberShape,
  numberText,
  passes,
  rowsNeeded,
  text,
  type Numbered,
  type Row,
} from "./measure.js";

/** What must not get worse while the target is reached: harm that the target cannot show. */
export const GuardSchema = z.strictObject({
  /** The kind of job or task, or the goal, whose table it is worked out from. */
  about: text,
  ...numberShape,
  /** What a change could spoil that this number would show. */
  why: text,
});
export type Guard = z.infer<typeof GuardSchema>;

/** The guard as it is stored, with what the program worked out when the finding was made. */
export const MeasuredGuardSchema = GuardSchema.extend({
  today: z.number(),
  /** The worst value that may still be chance. */
  limit: z.number(),
  /** Over how many later runs or tasks it is held against that. */
  over: z.number().int().positive(),
});
export type MeasuredGuard = z.infer<typeof MeasuredGuardSchema>;

export const maximumGuards = 4;

/** The rows that guards are worked out from, by what they are about. */
export type Tables = ReadonlyMap<string, readonly Row[]>;

/** How many standard errors may be chance: the usual two, exceeded about once in 40 times. */
const chance = 2;

/** How much the rows differ in a number. */
function variance(rows: readonly Row[], asked: Numbered): number {
  if (asked.number === "share") {
    // One more row each way, so that a share of 0 or 100 is not taken for certain.
    const passing = rows.filter((row) => passes(row, asked)).length;
    const part = (passing + 1) / (rows.length + 2);
    return 100 ** 2 * part * (1 - part);
  }
  const amounts = amountsOf(rows, asked);
  // One row does not show how much rows differ, so it may be as much as the number itself.
  if (amounts.length < 2) return (amounts[0] ?? 0) ** 2;
  const mean = amounts.reduce((sum, value) => sum + value, 0) / amounts.length;
  return amounts.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (amounts.length - 1);
}

/** The worst value that later rows may have by chance alone, when nothing has changed. */
function chanceLimit(rows: readonly Row[], guard: Guard): number {
  const count = guard.number === "share" ? rows.length : amountsOf(rows, guard).length;
  const room = chance * Math.sqrt(variance(rows, guard) * (1 / count + 1 / rowsNeeded(rows)));
  return inDigits(measure(rows, guard)! + (guard.better === "lower" ? room : -room), guard);
}

export function measuredGuard(guard: Guard, tables: Tables): MeasuredGuard {
  const rows = tables.get(guard.about)!;
  const today = measure(rows, guard)!;
  return { ...guard, today, limit: chanceLimit(rows, guard), over: rowsNeeded(rows) };
}

const sameNumber = (left: Numbered, right: Numbered): boolean =>
  (["number", "field", "test", "value"] as const).every((key) => left[key] === right[key]);

/** Why a guard would not show harm; null when it can. */
function guardError(
  guard: Guard,
  own: string,
  success: Numbered | null,
  tables: Tables,
): string | null {
  const { about, number, better } = guard;
  const rows = tables.get(about);
  if (rows === undefined) return `there is no table about ${about}`;
  if (about === own && success !== null && sameNumber(guard, success))
    return "it is the number of the success itself";
  const error = numberError(guard, rows);
  if (error !== null) return error;
  const limit = chanceLimit(rows, guard);
  if (better === "higher" ? limit <= 0 : number === "share" && limit >= 100)
    return `it is ${measure(rows, guard)} today, and no later value would be worse than chance`;
  return null;
}

/**
 * Why the guards of a finding about `own` do not protect; empty when they do. `success` is null
 * when no field shows it yet.
 */
export function guardErrors(
  guards: readonly Guard[],
  own: string,
  success: Numbered | null,
  tables: Tables,
): string[] {
  const errors = guards.flatMap((guard) => {
    const error = guardError(guard, own, success, tables);
    return error === null ? [] : [`its guard ${numberText(guard)} about ${guard.about}: ${error}`];
  });
  const isTwice = guards.some((guard, index) =>
    guards.slice(0, index).some((one) => one.about === guard.about && sameNumber(one, guard)),
  );
  if (isTwice) errors.push("two of its guards are the same number");
  const others = [...tables.keys()].filter((about) => about !== own);
  if (others.length > 0 && guards.every((guard) => guard.about === own))
    errors.push(`no guard is about other work, which is one of ${others.join(", ")}`);
  return errors;
}

/** A guard that is broken; null for one that the later rows no longer hold. */
export type Harm = { readonly guard: MeasuredGuard; readonly value: number | null };

/** Where the guards stand over the later rows of what each is about. */
export function guardsNow(
  guards: readonly MeasuredGuard[],
  laterOf: (about: string) => readonly Row[],
): {
  readonly harm: readonly Harm[];
  readonly waiting: { readonly about: string; readonly have: number; readonly over: number } | null;
} {
  const harm: Harm[] = [];
  let waiting: { about: string; have: number; over: number } | null = null;
  for (const guard of guards) {
    const later = laterOf(guard.about);
    if (later.length < guard.over) {
      waiting ??= { about: guard.about, have: later.length, over: guard.over };
      continue;
    }
    const value = measure(later.slice(-guard.over), guard);
    if (value === null || !isWithin(value, guard.better, guard.limit)) harm.push({ guard, value });
  }
  return { harm, waiting };
}

export const guardText = (guard: MeasuredGuard): string =>
  `${guard.about}, ${goalText(guard, "limit", guard.limit)}`;

export function harmText({ guard, value }: Harm): string {
  const now = value === null ? "no longer there" : `${inUnit(value, guard)} now`;
  return `${guard.about}, ${numberText(guard)} is ${now}`;
}

/** Whether a table is large enough for a guard. */
export const canGuard = (rows: readonly Row[]): boolean => rows.length >= fewestRows;
