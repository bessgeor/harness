import { z } from "zod";

const text = z.string().min(1);

/** A number that code counts in the built app or its source, which may not get worse. */
const CountCheckSchema = z.strictObject({
  /** The block for `measure` that counts it. */
  block: text,
  /** What the block is asked, as the goal's own measure is handed to its tool. */
  measure: z.json().optional(),
  /** Where the number is in the block's `output`, with dots between names; of a list, its length. */
  number: z.string().regex(/^[\w-]+(?:\.[\w-]+)*$/),
  better: z.enum(["less", "more"]),
});
export type CountCheck = z.infer<typeof CountCheckSchema>;

/** A test that has to stay and to pass. */
const TestCheckSchema = z.strictObject({ project: text, test: text });

const shared = {
  name: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  /** What it protects, in plain words. */
  about: text,
  /** How work toward the goal could harm that. */
  why: text,
  /** Whether a job of the harness found it, so that the goal's file does not name it. */
  found: z.literal(true).optional(),
};

/**
 * What work toward a goal may not make worse, checked by code only. `taken` says when: with every
 * task, with what a round of tasks makes together, or only at the goal's end, for a slow one. All
 * counts are taken at the end once more.
 */
export const GuardSchema = z.union([
  z.strictObject({
    ...shared,
    check: CountCheckSchema,
    taken: z.enum(["task", "wave", "finish"]),
  }),
  z.strictObject({ ...shared, check: TestCheckSchema, taken: z.enum(["task", "wave"]) }),
]);
export type Guard = z.infer<typeof GuardSchema>;
export type CountGuard = Guard & { readonly check: CountCheck };
type TestGuard = Exclude<Guard, CountGuard>;

const isCount = (guard: Guard): guard is CountGuard => "block" in guard.check;

export const countGuards = (guards: readonly Guard[] = []): CountGuard[] => guards.filter(isCount);

/** The tests that guards name, as a plan names its own; those of `taken` alone when it is given. */
export const guardTests = (guards: readonly Guard[] = [], taken?: Guard["taken"]) =>
  guards
    .filter((guard): guard is TestGuard => !isCount(guard))
    .filter((guard) => taken === undefined || guard.taken === taken)
    .map(({ check }) => ({ project: check.project, name: check.test }));

/** JSON with the names of every object in one order. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, part: unknown) =>
    typeof part === "object" && part !== null && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([left], [right]) => (left < right ? -1 : 1)))
      : part,
  );

/** What a count is known by: one that is counted otherwise is another. */
export const countKey = ({ name, check }: CountGuard) => canonical([name, check]);

type GuardedGoal = {
  readonly measure: { readonly tool: string };
  readonly acceptance: { readonly tests: readonly { readonly project: string }[] };
  readonly guards?: readonly Guard[] | undefined;
};

/** Why a goal's guards protect nothing; empty when they can. */
export function guardErrors({ measure, acceptance, guards = [] }: GuardedGoal): string[] {
  const names = guards.map(({ name }) => name);
  const projects = acceptance.tests.map(({ project }) => project);
  return [
    ...names
      .filter((name, index) => names.indexOf(name) !== index)
      .map((name) => `two guards are named ${name}`),
    ...countGuards(guards)
      .filter(
        ({ check }) =>
          check.block === measure.tool && canonical(check.measure) === canonical(measure),
      )
      .map(({ name }) => `the guard ${name} counts what the goal's own measure counts`),
    ...guardTests(guards)
      .filter(({ project }) => !projects.includes(project))
      .map(
        ({ project, name }) =>
          `the guard's test ${name} is in ${project}, not a test project of the goal`,
      ),
  ];
}

/** The goal's guards that a person wrote into its file. */
export const ownGuards = (guards: readonly Guard[] = []): Guard[] =>
  guards.filter(({ found }) => found !== true);

export const isWorse = (now: number, start: number, { better }: CountCheck): boolean =>
  better === "less" ? now > start : now < start;

/** The guards as whoever plans, writes or reviews a change reads them. */
export const guardLines = (guards: readonly Guard[] = []): string[] =>
  guards.length === 0
    ? []
    : [
        "What no change may make worse; programs check it, and a change that harms it goes back:",
        ...guards.map(({ name, about, why, check }) => {
          const shown = "test" in check ? `; the test ${check.test} has to stay and to pass` : "";
          return `- ${name}: ${about} (${why})${shown}`;
        }),
      ];
