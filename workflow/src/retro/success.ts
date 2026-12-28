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
 * How it shows that what a finding asks for has helped: a number over the rows of the table, today
 * and again over the runs or tasks that come later.
 */
export const SuccessSchema = z.strictObject({
  ...numberShape,
  target: z.number(),
  /** Why this number moves when the problem is gone, and not for another reason. */
  why: text,
});
export type Success = z.infer<typeof SuccessSchema>;

/** The measure as it is stored, with what the program worked out when the finding was made. */
export const MeasuredSuccessSchema = SuccessSchema.extend({
  today: z.number(),
  /** Over how many later runs or tasks the target has to be reached. */
  over: z.number().int().positive(),
});
export type MeasuredSuccess = z.infer<typeof MeasuredSuccessSchema>;

const reaches = (value: number, { better, target }: Success): boolean =>
  isWithin(value, better, target);

/** Why a measure cannot be taken; empty when it can. `shown` are the rows that show the problem. */
export function successErrors(
  success: Success,
  rows: readonly Row[],
  shown: readonly Row[],
): string[] {
  const { number, field, target } = success;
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

/** The measure with today's number over the rows of the table. */
export const measured = (success: Success, rows: readonly Row[]): MeasuredSuccess => ({
  ...success,
  today: measure(rows, success)!,
  over: rowsNeeded(rows),
});

/** Whether a finding's target is reached by now, without harm. */
export type SuccessNow =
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
  success: MeasuredSuccess,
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

/**
 * The measure in words, for example `share of verdict is reject: 40% today, target at most 10%`,
 * with what must not get worse.
 */
export function successText(success: MeasuredSuccess, guards: readonly MeasuredGuard[]): string {
  const target = goalText(success, "target", success.target);
  return [target, ...guards.map((guard) => `no harm to ${guardText(guard)}`)].join("; ");
}

export function successNowText(now: SuccessNow, success: MeasuredSuccess): string {
  if (now.state === "waiting") {
    const { have, over, about } = now;
    const what = about === undefined ? "waits for later work" : `reached, waits for later ${about}`;
    return `${what}, ${have} of ${over}`;
  }
  const harm = (now.harm ?? []).map((one) => `harm to ${harmText(one)}`);
  return [`${now.state}, ${inUnit(now.value, success)} now`, ...harm].join("; ");
}
