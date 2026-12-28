import { z } from "zod";
import type { SourceGoal } from "./goal-file.js";
import { measured, situation, untrusted, type GoalJobPaths } from "./goal-prompts.js";
import { guardErrors, GuardSchema, type Guard } from "./guards.js";
import type { ModelAssessment } from "./model-assessment.js";

/** Bumped when the prompt changes, so records of different prompts are told apart. */
export const guardPromptVersion = "guards-v1";

/** Something that work toward a goal could harm, which a guard or a reason has to answer. */
export type GuardArea = { readonly name: string; readonly about: string };

export type GuardBrief = {
  readonly goal: SourceGoal;
  readonly assessment: ModelAssessment;
  readonly areas: readonly GuardArea[];
  /** What programs check of every change already. */
  readonly checked: readonly string[];
  /** The blocks that can count something, with what each does. */
  readonly blocks: readonly { readonly name: string; readonly does: string }[];
  /** Why the last answer was sent back. */
  readonly findings: readonly string[];
};

const text = z.string().min(1);

/** A small change that does what a guard is there to notice. */
const HarmSchema = z.strictObject({
  /** What it breaks, in plain words. */
  says: text,
  edits: z
    .array(z.strictObject({ file: text, old: text, new: z.string() }))
    .min(1)
    .max(5),
});
export type Harm = z.infer<typeof HarmSchema>;

/** The answer of the job that looks for a goal's guards. */
export const GuardAnswerSchema = z.strictObject({
  outcome: z.enum(["found", "stuck"]),
  summary: text,
  guards: z.array(
    z.strictObject({
      /** The area it protects, by its name. */
      area: text,
      name: text,
      about: text,
      why: text,
      /** One of the two, and null for the other. */
      count: z
        .strictObject({
          block: text,
          /** What the block is asked, as JSON; null when it needs nothing. */
          measure: z.string().nullable(),
          number: text,
          better: z.enum(["less", "more"]),
        })
        .nullable(),
      test: z.strictObject({ project: text, name: text }).nullable(),
      taken: z.enum(["task", "wave", "finish"]),
      harm: HarmSchema,
    }),
  ),
  /** The areas without a guard, each with the reason. */
  open: z.array(z.strictObject({ area: text, reason: text })),
  cheats: z.array(text),
});
export type GuardAnswer = z.infer<typeof GuardAnswerSchema>;

/** The guards of an answer in the form of a goal's file, or what is wrong with the answer. */
export function readGuards(
  answer: GuardAnswer,
  brief: Pick<GuardBrief, "goal" | "areas" | "blocks">,
): { readonly guards: readonly Guard[]; readonly problems: readonly string[] } {
  const { goal, areas, blocks } = brief;
  const problems: string[] = [];
  const guards: Guard[] = [];
  const answered = [...answer.guards, ...answer.open].map(({ area }) => area);
  const names = areas.map(({ name }) => name);
  for (const name of names) if (!answered.includes(name)) problems.push(`${name} has no answer`);
  for (const area of new Set(answered))
    if (!names.includes(area)) problems.push(`${area} is not one of the areas`);
  for (const { area } of answer.open)
    if (answer.guards.some((guard) => guard.area === area))
      problems.push(`${area} has a guard and a reason to have none`);
  if (answer.guards.length === 0) problems.push("nothing is protected: a goal needs a guard");
  for (const { name, about, why, count, test, taken } of answer.guards) {
    if ((count === null) === (test === null)) {
      problems.push(`${name} needs a count or a test, and not both`);
      continue;
    }
    let check: unknown = test === null ? null : { project: test.project, test: test.name };
    if (count !== null) {
      const { measure, ...rest } = count;
      try {
        check = measure === null ? rest : { ...rest, measure: JSON.parse(measure) as unknown };
      } catch {
        problems.push(`${name}: its measure is no JSON`);
        continue;
      }
      if (!blocks.some((block) => block.name === count.block))
        problems.push(`${name}: there is no block ${count.block} that counts`);
    }
    if (goal.acceptance.tests.some((item) => item.desktop && item.project === test?.project))
      problems.push(`${name}: ${test!.project} opens windows, and a guard's test must not`);
    const read = GuardSchema.safeParse({ name, about, why, check, taken, found: true });
    if (read.success) guards.push(read.data);
    else problems.push(`${name}: ${read.error.issues.map(({ message }) => message).join("; ")}`);
  }
  const all = [...(goal.guards ?? []), ...guards];
  return { guards, problems: [...problems, ...guardErrors({ ...goal, guards: all })] };
}

export function guardPrompt(
  brief: GuardBrief,
  context: readonly string[],
  paths: GoalJobPaths,
): string {
  const { goal, areas, checked, blocks, findings } = brief;
  return [
    ...situation(goal, guardPromptVersion),
    ...measured(goal, brief.assessment, paths),
    "",
    "The goal's measure shows success. Find what protects the app from harm on the way there, " +
      "above all where the measure does not look. A person sees your answer with the goal.",
    `The source is in ${paths.source} (read only). In ${paths.context}: ${context.join(", ")}.`,
    "INTENT.md and SYNTHESIS.md are the goal's intent and decisions. What a person ruled there " +
      "stands, also about what to protect and how.",
    "",
    "Programs check this of every change already, so it needs no guard:",
    ...checked.map((says) => `- ${says}`),
    "",
    "Answer each of these areas, with one guard or more, or under open with the reason why it " +
      "needs none or why nothing can check it yet:",
    ...areas.map(({ name, about }) => `- ${name}: ${about}`),
    "",
    "A guard is checked by code only:",
    `- count: a number that a block puts out, which no change may make worse by any amount. ${
      blocks.length === 0 ? "The project has no block that counts." : "The blocks:"
    }`,
    ...blocks.map(({ name, does }) => `  - ${name}: ${does}`),
    "  measure is what the block is asked, as JSON, and number the place of the number in its " +
      "output, with dots between names; of a list the length counts. The programs of the blocks " +
      "in the context folder show both. Name no number that differs between two runs, such as a time.",
    "- test: a test that is there now and passes, by its project and its full name, " +
      "Namespace.Class.Method. Read it: it has to fail when what you protect is harmed. The projects: " +
      goal.acceptance.tests
        .filter(({ desktop }) => !desktop)
        .map(({ project }) => project)
        .join(", "),
    "- taken: task when it takes seconds, wave when it takes a few minutes, finish for a slow count. " +
      "A test is taken with a task or a wave.",
    "- Do not repeat the goal's own measure, and invent no block and no test. When only a new one " +
      "could check an area, leave the area open and say what is missing.",
    "- harm: a small change of the app that does what the guard is there to notice, and still " +
      "builds. The harness makes it in a copy, and the guard has to fail there; then the copy is " +
      "thrown away. Each edit replaces the text old, which is in the file exactly once, with new. " +
      `Edit only files under ${goal.areas.join(", ")} and no test. says tells in plain words what it breaks.`,
    "- about says what is protected and why says how work toward this goal could harm it, both in " +
      "plain words for a person who has not read the code.",
    "",
    "cheats: the ways to bring the measure to its goal while the app gets worse or the goal's " +
      "sentences are not true, each in one sentence. Reviewers get them.",
    "",
    'Answer "found" with a short summary, or "stuck" with the reason when it cannot be done.',
    ...(findings.length === 0 ? [] : untrusted("Your last answer was sent back", findings)),
  ].join("\n");
}

/** The name of a block's program in the job's context folder. */
export const blockFile = (block: string, file: string) =>
  `block-${block}-${file.replaceAll("/", "-")}`;
