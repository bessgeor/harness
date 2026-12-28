import { z } from "zod";

/** What only a person can say about a goal, with the answers that a job found possible. */
export const PersonQuestionSchema = z.strictObject({
  question: z.string().min(1),
  /** What the answer changes. */
  why: z.string().min(1),
  /** The recommended answer first. */
  options: z.array(z.string().min(1)).min(2).max(4),
});
export type PersonQuestion = z.infer<typeof PersonQuestionSchema>;

/** What a person said to a question. */
export type PersonAnswer = {
  readonly question: string;
  readonly answer: string;
  readonly date: string;
};

/** The dimensions of GSD Path's research, each the work of one job. */
export const researchDimensions = ["domain", "stack", "pitfalls", "similar"] as const;
export type ResearchDimension = (typeof researchDimensions)[number];

/**
 * What research answers for every goal, whatever else is open. Without it a goal's decisions know
 * only what the project has already.
 */
export const standingQuestions: readonly {
  readonly question: string;
  readonly dimension: ResearchDimension;
}[] = [
  {
    question:
      "Which tools, libraries, frameworks and practices from outside this project can prove each " +
      "success criterion, and which of them keep it true once the goal is done, also against a " +
      "change that goes around it?",
    dimension: "stack",
  },
  {
    question:
      "How do others do this kind of work, with which existing tools or designs, and what speaks " +
      "for and against each of them here?",
    dimension: "similar",
  },
];

/** The answer of a job whose work lies in the files it wrote. */
export const WrittenSchema = z.strictObject({
  outcome: z.enum(["written", "stuck"]),
  summary: z.string().min(1),
});

/** The most questions a person gets at once. */
export const maximumQuestions = 5;

/** The answer of a job that may need a person first. */
export const AskingSchema = z.strictObject({
  outcome: z.enum(["written", "ask", "stuck"]),
  summary: z.string().min(1),
  questions: z.array(PersonQuestionSchema).max(maximumQuestions),
  /** For each question tagged RESEARCH in the intent, in its order, the dimensions that answer it. */
  research: z.array(z.array(z.enum(researchDimensions)).min(1)),
});
export type Asking = z.infer<typeof AskingSchema>;

const said = z.string().min(1);

/** What a person sees first of a goal: few words for somebody who has not read its files. */
export const ShownSchema = z.strictObject({
  /** The most important one first. */
  decisions: z
    .array(
      z.strictObject({
        decided: said,
        why: said,
        /** Whether it takes something that the project does not have yet. */
        outside: z.boolean(),
        /** What else was considered, and why it lost. */
        instead: z
          .array(z.strictObject({ option: said, why: said, outside: z.boolean() }))
          .min(1)
          .max(4),
      }),
    )
    .min(1)
    .max(6),
  /** One for each success criterion of the intent, in their order. */
  proof: z.array(z.strictObject({ says: said, proven: said, kept: said })).min(1),
});
export type Shown = z.infer<typeof ShownSchema>;

/** The answer of a job that decides, or changes what was decided. */
export const DecidedSchema = z.strictObject({
  ...AskingSchema.shape,
  /** Null unless the files are written. */
  shown: ShownSchema.nullable(),
});
export type Decided = z.infer<typeof DecidedSchema>;

export const validateAsking = ({
  outcome,
  questions,
}: Pick<Asking, "outcome" | "questions">): string[] =>
  (outcome === "ask") === questions.length > 0
    ? []
    : ["questions belong to the outcome ask, which needs at least one"];

export const validateDecided = (decided: Decided): string[] => {
  const { outcome, shown } = decided;
  const problems = validateAsking(decided);
  if ((outcome === "written") !== (shown !== null))
    problems.push("shown belongs to the outcome written, which needs it");
  const options = shown?.decisions.flatMap((item) => [item, ...item.instead]) ?? [];
  if (shown !== null && !options.some(({ outside }) => outside))
    problems.push(
      "no option comes from outside the project: weigh what the research found there against what " +
        "the project has",
    );
  return problems;
};
