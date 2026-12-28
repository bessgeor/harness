import { z } from "zod";

export const text = z.string().trim().min(1);

/** A number over the rows of a table, which the program works out itself. */
export const numberShape = {
  /** `share`: the percentage of rows whose field passes the test; `mean`: the field's mean. */
  number: z.enum(["share", "mean"]),
  /** The field, with dots for one inside another; of a list, any entry (share) or the sum. */
  field: text,
  /** For a share, what the field must be or contain; null for a mean. */
  test: z.enum(["is", "contains"]).nullable(),
  value: z.string().nullable(),
  better: z.enum(["lower", "higher"]),
};
const NumberSchema = z.strictObject(numberShape);
export type Numbered = z.infer<typeof NumberSchema>;

export type Row = object;

/** Fields that name one row, so that no later row can have the same value. */
const identities: readonly string[] = [
  "run",
  "task",
  "id",
  "startedUtc",
  "finishedUtc",
  "jobs.name",
  "jobs.startedUtc",
];

/** A longer value is a sentence of one answer, which no later answer repeats word for word. */
const longestValue = 60;

/** What a row holds at a path; an entry of a list each, but a list at its end stays one. */
function valuesAt(value: unknown, path: readonly string[]): unknown[] {
  const [name, ...rest] = path;
  if (name === undefined) return [value];
  if (Array.isArray(value)) return value.flatMap((entry) => valuesAt(entry, path));
  if (typeof value !== "object" || value === null || !Object.hasOwn(value, name)) return [];
  return valuesAt((value as Readonly<Record<string, unknown>>)[name], rest);
}

const at = (row: Row, { field }: Numbered): unknown[] => valuesAt(row, field.split("."));

export function passes(row: Row, asked: Numbered): boolean {
  const wanted = asked.value ?? "";
  return at(row, asked)
    .map(String)
    .some((value) => (asked.test === "is" ? value === wanted : value.includes(wanted)));
}

/** The sum of a row's numbers at the field, a list counting its entries; null without any. */
function amount(row: Row, asked: Numbered): number | null {
  const numbers = at(row, asked).flatMap((value) => {
    if (Array.isArray(value)) return [value.length];
    return typeof value === "number" ? [value] : [];
  });
  return numbers.length === 0 ? null : numbers.reduce((sum, value) => sum + value, 0);
}

export const amountsOf = (rows: readonly Row[], asked: Numbered): number[] =>
  rows.map((row) => amount(row, asked)).filter((value) => value !== null);

/** A number as it is stored and shown. */
export const inDigits = (value: number, { number }: Numbered): number =>
  Number(value.toFixed(number === "share" ? 1 : 4));

/** The number over these rows; null when they do not have it. */
export function measure(rows: readonly Row[], asked: Numbered): number | null {
  if (asked.number === "share") {
    if (rows.length === 0) return null;
    const passing = rows.filter((row) => passes(row, asked)).length;
    return inDigits((100 * passing) / rows.length, asked);
  }
  const amounts = amountsOf(rows, asked);
  if (amounts.length === 0) return null;
  return inDigits(amounts.reduce((sum, value) => sum + value, 0) / amounts.length, asked);
}

export const isWithin = (value: number, better: Numbered["better"], limit: number): boolean =>
  better === "lower" ? value <= limit : value >= limit;

/** Why a number cannot be worked out over these rows; null when it can. */
export function numberError(asked: Numbered, rows: readonly Row[]): string | null {
  const { number, field, test, value } = asked;
  if (identities.includes(field)) return `its field ${field} names one row and never comes again`;
  if (number === "share" && (test === null || !value)) return "a share needs a test and a value";
  if (value !== null && value.length > longestValue)
    return `its value is longer than ${longestValue} characters, so later ones cannot repeat it`;
  if (number === "mean" && (test !== null || value !== null))
    return "a mean has no test and no value";
  if (!rows.some((row) => at(row, asked).length > 0)) return `no row has the field ${field}`;
  return measure(rows, asked) === null ? `its field ${field} holds no numbers there` : null;
}

/** A rare problem needs as many rows again as it was found in, within reason. */
export const fewestRows = 5;
export const mostRows = 40;
export const rowsNeeded = (rows: readonly Row[]): number =>
  Math.min(Math.max(rows.length, fewestRows), mostRows);

export const inUnit = (value: number, { number }: Pick<Numbered, "number">): string =>
  `${value}${number === "share" ? "%" : ""}`;

export const numberText = ({ number, field, test, value }: Numbered): string =>
  number === "share" ? `share where ${field} ${test} "${value}"` : `mean ${field}`;

/** A number with where it stood and where it has to be. */
export function goalText(asked: Numbered & { today: number }, word: string, limit: number): string {
  const side = asked.better === "lower" ? "at most" : "at least";
  const today = inUnit(asked.today, asked);
  return `${numberText(asked)}: ${today} when found, ${word} ${side} ${inUnit(limit, asked)}`;
}
