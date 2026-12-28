import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { readBlocks } from "../blocks/block-lists.js";
import { goalPrograms } from "../blocks/goal-blocks.js";
import { GoalFileSchema, readGoalFile } from "../goal/goal-file.js";
import { harnessRoot } from "../harness-root.js";
import { SetupError } from "../host/setup-error.js";
import { sha256Text } from "../steps/fingerprint.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";
import { engineRecords } from "./proofs.js";

const PersonAnswerSchema = z.strictObject({
  /** Whether the goal may be planned and built as it was shown. */
  goOn: z.boolean(),
  /** The person's own words. */
  said: z.string().min(1),
  at: z.iso.datetime(),
});

const PersonRequestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  goal: z.string().min(1),
  title: z.string().min(1),
  statements: z.array(z.string().min(1)),
  /** What GSD Path's phases up to Decide left behind, to be shown with a summary. */
  intent: z.string(),
  decisions: z.string(),
  /** Of all of the goal's file, the intent and the decisions. An answer names it. */
  key: z.string().regex(/^[0-9a-f]{64}$/),
  answer: PersonAnswerSchema.nullable(),
});
export type PersonRequest = z.infer<typeof PersonRequestSchema>;

/** Where a goal lies: its file, the engine's project with its intent, and the harness's records. */
export type GoalPlace = {
  readonly repositoryRoot: string;
  readonly project: string;
  readonly records: string;
  readonly name: string;
};

const requestPath = (records: string) => join(records, "person-request.json");

/** The goal as a person has to see it now. */
function shownGoal({ repositoryRoot, project, name }: GoalPlace): PersonRequest {
  const goal = readGoalFile(repositoryRoot, name, GoalFileSchema);
  if (goal.step === "develop") goalPrograms(goal, () => readBlocks(harnessRoot, repositoryRoot));
  // A checkout may change line ends, and that is no change of the goal.
  const read = (path: string) => {
    const file = join(project, engineRecords, path);
    if (!existsSync(file))
      throw new SetupError(`The goal ${name} has no ${engineRecords}/${path}.`);
    return readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  };
  const intent = read("intent/INTENT.md");
  const decisions = read("research/SYNTHESIS.md");
  return {
    schemaVersion: 1,
    goal: name,
    title: goal.title,
    statements: goal.statements.map(({ says }) => says),
    intent,
    decisions,
    key: sha256Text(JSON.stringify([goal, intent, decisions])),
    answer: null,
  };
}

/** What a person is or was last asked about the goal; null before the first time. */
export function personRequest(records: string): PersonRequest | null {
  const path = requestPath(records);
  return existsSync(path) ? readDocument(path, PersonRequestSchema) : null;
}

/**
 * Why the engine has to wait for a person before it goes on with the goal; null once they agreed to
 * exactly what lies there now. Asks them, with a request in the records, when it is not what they
 * were asked about last.
 */
export function approvalGap(place: GoalPlace): string | null {
  const now = shownGoal(place);
  const asked = personRequest(place.records);
  if (asked?.key !== now.key) writeDocument(requestPath(place.records), now);
  const answer = asked?.key === now.key ? asked.answer : null;
  if (answer === null) return `the goal ${place.name} waits for a person to look at it`;
  return answer.goOn ? null : `a person wants the goal ${place.name} changed: ${answer.said}`;
}

/** Takes what a person said to the request `key`; one that is not the open request is refused. */
export function answerRequest(
  records: string,
  key: string,
  answer: z.infer<typeof PersonAnswerSchema>,
): void {
  const asked = personRequest(records);
  if (asked === null) throw new SetupError(`No person was asked anything in ${records}.`);
  if (asked.key !== key)
    throw new SetupError(`The goal ${asked.goal} changed since the person saw it. Show it again.`);
  writeDocument(requestPath(records), { ...asked, answer: PersonAnswerSchema.parse(answer) });
}
