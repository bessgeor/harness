import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { SetupError } from "../host/setup-error.js";
import { readDocument } from "../steps/read-document.js";
import { answerRequest, personRequest } from "./goal-approval.js";
import { guardsText } from "./found-guards.js";
import { shownText } from "./shown-goal.js";
import { correctedText } from "./wrong-line.js";
import { answerQuestions, askedQuestions } from "./person-questions.js";

export const personUsage = `npm run person -- <command>

What the harness asks a person about the goals it works on with the engine. Whoever runs the
harness shows it to that person, with a summary, and passes on their own words.

  list                          the goals that wait for a person, and for what
  show <goal>                   everything the person has to see
  answer <goal> --from <file>   passes on what they said, from a JSON file of one of two forms:
                                  {"answers": [{"question": "...", "answer": "..."}]}
                                  {"key": "...", "goOn": true, "said": "..."}
                                With "goOn": false the harness changes the intent and the decisions
                                as they said, and asks them again.

It ends with 0, or with 3 when it could not do that.`;

const SaidSchema = z.union([
  z.strictObject({
    answers: z
      .array(z.strictObject({ question: z.string().min(1), answer: z.string().min(1) }))
      .min(1),
  }),
  z.strictObject({ key: z.string(), goOn: z.boolean(), said: z.string().min(1) }),
]);

export type PersonDesk = {
  /** The folder with a folder of records for each goal. */
  readonly goals: string;
  readonly now: () => Date;
  readonly log: (line: string) => void;
};

/** What a goal waits for a person with. */
function waiting(records: string) {
  const questions = askedQuestions(records).filter(({ answer }) => answer === null);
  const request = personRequest(records);
  return { questions, request: request?.answer === null ? request : null };
}

const waitsFor = ({ questions, request }: ReturnType<typeof waiting>): string[] => [
  ...(questions.length > 0 ? [`answers to ${questions.length} questions`] : []),
  ...(request === null ? [] : ["a look at the goal before it is planned and built"]),
];

function list({ goals, log }: PersonDesk): void {
  const names = existsSync(goals) ? readdirSync(goals).sort() : [];
  const lines = names.flatMap((name) => {
    const wanted = waitsFor(waiting(join(goals, name)));
    return wanted.length === 0 ? [] : [`${name} waits for ${wanted.join(" and ")}.`];
  });
  for (const line of lines.length > 0 ? lines : ["No goal waits for a person."]) log(line);
}

function show({ log }: PersonDesk, goal: string, records: string): void {
  const { questions, request } = waiting(records);
  if (questions.length === 0 && request === null) {
    log(`The goal ${goal} does not wait for a person.`);
    return;
  }
  for (const { question, why, options } of questions)
    log(
      [
        `Question: ${question}`,
        `  What the answer changes: ${why}`,
        ...options.map((option, at) => `  - ${option}${at === 0 ? " (recommended)" : ""}`),
      ].join("\n"),
    );
  if (request === null) return;
  const { title, statements, intent, decisions, guards, shown, key, refused, corrected } = request;
  log(
    [
      ...(refused === undefined
        ? []
        : [`They wanted: ${refused.said}\nIt was not done: ${refused.reason}\n`]),
      ...(corrected === undefined ? [] : [correctedText(corrected)]),
      `Goal: ${title}`,
      ...statements.map((says) => `- ${says}`),
      ...(shown == null ? [] : [`\n----- In short\n\n${shownText(shown)}`]),
      `\n----- The intent\n\n${intent.trim()}`,
      `\n----- The decisions\n\n${decisions.trim()}`,
      ...(guards === null ? [] : [`\n----- What protects from harm\n\n${guardsText(guards)}`]),
      `\n----- May it be planned and built like this? The answer names the key ${key}`,
    ].join("\n"),
  );
}

function answer({ now, log }: PersonDesk, goal: string, records: string, file: string): void {
  const said = readDocument(file, SaidSchema);
  const at = now().toISOString();
  if ("answers" in said) answerQuestions(records, said.answers, at.slice(0, 10));
  else answerRequest(records, said.key, { goOn: said.goOn, said: said.said, at });
  const left = waitsFor(waiting(records));
  log(
    left.length === 0
      ? `The goal ${goal} has its answer and goes on when it is run again.`
      : `The goal ${goal} still waits for ${left.join(" and ")}.`,
  );
}

/** Runs one of the commands that `personUsage` describes. */
export function runPersonCommand(args: readonly string[], desk: PersonDesk): void {
  const [command, goal, option, file, ...rest] = args;
  if (command === "--help") return desk.log(personUsage);
  if (command === "list" && goal === undefined) return list(desk);
  if (goal !== undefined && rest.length === 0) {
    const isShow = command === "show" && option === undefined;
    const isAnswer = command === "answer" && option === "--from" && file !== undefined;
    if (isShow || isAnswer) {
      const isKnown = existsSync(desk.goals) && readdirSync(desk.goals).includes(goal);
      if (!isKnown) throw new SetupError(`The engine has no records of a goal ${goal}.`);
      const records = join(desk.goals, goal);
      return isShow ? show(desk, goal, records) : answer(desk, goal, records, file!);
    }
  }
  throw new SetupError(`Unknown arguments: ${args.join(" ")}\n\n${personUsage}`);
}
