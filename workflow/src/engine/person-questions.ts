import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import {
  PersonQuestionSchema,
  type PersonAnswer,
  type PersonQuestion,
} from "../goal/intent-schemas.js";
import { SetupError } from "../host/setup-error.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";

const AskedQuestionSchema = PersonQuestionSchema.extend({
  /** What the person said, in their own words; null while the question is open. */
  answer: z.string().min(1).nullable(),
  /** The day they said it. */
  date: z.iso.date().nullable(),
});
export type AskedQuestion = z.infer<typeof AskedQuestionSchema>;

const PersonQuestionsSchema = z.strictObject({
  schemaVersion: z.literal(1),
  questions: z.array(AskedQuestionSchema),
});

const questionsPath = (records: string) => join(records, "person-questions.json");

/** Everything that the goal's jobs asked a person so far, in the order they asked it. */
export function askedQuestions(records: string): readonly AskedQuestion[] {
  const path = questionsPath(records);
  return existsSync(path) ? readDocument(path, PersonQuestionsSchema).questions : [];
}

const keep = (records: string, questions: readonly AskedQuestion[]) =>
  writeDocument(questionsPath(records), { schemaVersion: 1, questions });

/** Lays questions into the goal's records for a person; one that lies there stays as it is. */
export function askQuestions(records: string, questions: readonly PersonQuestion[]): void {
  const asked = askedQuestions(records);
  const known = new Set(asked.map(({ question }) => question));
  const added = questions.filter(({ question }) => !known.has(question));
  if (added.length > 0)
    keep(records, [...asked, ...added.map((item) => ({ ...item, answer: null, date: null }))]);
}

/** What a person said so far, for the jobs. */
export function personAnswers(records: string): PersonAnswer[] {
  return askedQuestions(records).flatMap(({ question, answer, date }) =>
    answer === null || date === null ? [] : [{ question, answer, date }],
  );
}

/** Takes a person's answers, all or none: each has to name a question that is still open. */
export function answerQuestions(
  records: string,
  answers: readonly Pick<PersonAnswer, "question" | "answer">[],
  date: string,
): void {
  const asked = askedQuestions(records);
  const said = new Map(answers.map(({ question, answer }) => [question, answer]));
  if (said.size < answers.length) throw new SetupError("A question is answered twice.");
  for (const question of said.keys())
    if (!asked.some((item) => item.question === question && item.answer === null))
      throw new SetupError(`No open question reads: ${question}`);
  keep(
    records,
    asked.map((item) => {
      const answer = said.get(item.question);
      return answer === undefined ? item : { ...item, answer, date };
    }),
  );
}
