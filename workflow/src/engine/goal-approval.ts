import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { readBlocks } from "../blocks/block-lists.js";
import { requireGoalBlocks } from "../blocks/goal-blocks.js";
import { GoalFileSchema, readGoalFile } from "../goal/goal-file.js";
import type { ApprovedGoal } from "../goal/approved-proof.js";
import type { WrongLine } from "../goal/goal-schemas.js";
import { ShownSchema } from "../goal/intent-schemas.js";
import { harnessRoot } from "../harness-root.js";
import { SetupError } from "../host/setup-error.js";
import { sha256Text } from "../steps/fingerprint.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";
import { writeRecord } from "./engine-records.js";
import { FoundGuardsSchema, foundGuards } from "./found-guards.js";
import { criteriaOf, shownFirst } from "./shown-goal.js";
import { askedQuestions } from "./person-questions.js";
import { engineRecords } from "./proofs.js";
import {
  correctionId,
  CorrectedSchema,
  lineStands,
  shownCorrection,
  type FoundWrong,
} from "./wrong-line.js";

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
  /** What nothing may make worse, what is left without a guard and why, and ways to cheat. */
  guards: FoundGuardsSchema.nullable(),
  /** The key decisions, the proof and what keeps it, in few words; absent in an older request. */
  shown: ShownSchema.nullable().optional(),
  /** Of the goal's file and all that is shown with it. An answer names it. */
  key: z.string().regex(/^[0-9a-f]{64}$/),
  answer: PersonAnswerSchema.nullable(),
  /** What they last wanted changed and why it was not done; absent when nothing was refused. */
  refused: z.strictObject({ said: z.string().min(1), reason: z.string().min(1) }).optional(),
  /** The line they had approved that turned out wrong; absent when none did. */
  corrected: CorrectedSchema.optional(),
});
export type PersonRequest = z.infer<typeof PersonRequestSchema>;

/** Where a goal lies: its file, the engine's project with its intent, and the harness's records. */
export type GoalPlace = {
  readonly repositoryRoot: string;
  readonly project: string;
  readonly records: string;
  readonly name: string;
};

/** The intent and the decisions as they lie in the engine's project now. */
export function decided(project: string): { readonly intent: string; readonly decisions: string } {
  const read = (path: string) =>
    readFileSync(join(project, engineRecords, path), "utf8").replaceAll("\r\n", "\n");
  return { intent: read(intentPath), decisions: read(decisionsPath) };
}

/** The engine's project folder of a goal, in the harness's records of it. */
export const engineProject = (records: string) => join(records, "project");

const requestPath = (records: string) => join(records, "person-request.json");

const intentPath = "intent/INTENT.md";
const decisionsPath = "research/SYNTHESIS.md";

/** The goal as a person has to see it now. */
function shownGoal({ repositoryRoot, project, records, name }: GoalPlace): PersonRequest {
  const goal = readGoalFile(repositoryRoot, name, GoalFileSchema);
  if (goal.step === "develop")
    requireGoalBlocks(goal, () => readBlocks(harnessRoot, repositoryRoot));
  // A checkout may change line ends, and that is no change of the goal.
  const read = (path: string) => {
    const file = join(project, engineRecords, path);
    if (!existsSync(file))
      throw new SetupError(`The goal ${name} has no ${engineRecords}/${path}.`);
    return readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  };
  const intent = read(intentPath);
  const decisions = read(decisionsPath);
  const guards = foundGuards(records);
  const shown = shownFirst(records);
  const corrected = shownCorrection(records, { intent, decisions });
  return {
    schemaVersion: 1,
    goal: name,
    title: goal.title,
    statements: goal.statements.map(({ says }) => says),
    intent,
    decisions,
    guards,
    shown,
    key: sha256Text(JSON.stringify([goal, intent, decisions, guards, shown])),
    answer: null,
    ...(corrected === null ? {} : { corrected }),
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
  if (answer === null) {
    const refused = asked?.key === now.key ? asked.refused : undefined;
    const why = refused === undefined ? "" : `, since their change was not made: ${refused.reason}`;
    return `the goal ${place.name} waits for a person to look at it${why}`;
  }
  return answer.goOn ? null : `a person wants the goal ${place.name} changed: ${answer.said}`;
}

/** A person's wish for another goal than the one they were shown. */
export type PersonWish = Pick<PersonRequest, "intent" | "decisions"> & {
  /** Tells this wish from every other one. */
  readonly id: string;
  readonly said: string;
};

/** An approved line that the code contradicts, to be corrected for the person who approved it. */
export type LineCorrection = Pick<PersonRequest, "intent" | "decisions"> & {
  readonly id: string;
  readonly wrong: WrongLine;
};

/** What changes a goal that went through the engine's phases before the plan. */
export type GoalEdit = PersonWish | LineCorrection;

/** What a person wants changed and nobody has worked in yet, or null. */
export function personWish(records: string): PersonWish | null {
  const asked = personRequest(records);
  if (asked === null || asked.answer?.goOn !== false) return null;
  const { key, intent, decisions, answer } = asked;
  const id = sha256Text(JSON.stringify([key, answer.said, answer.at])).slice(0, 12);
  return { id, said: answer.said, intent, decisions };
}

type EditPlace = Pick<GoalPlace, "project" | "records">;

/** Puts back what the person saw, since an edit that was refused may have left its files behind. */
function putBack({ project, records }: EditPlace): PersonRequest {
  const asked = personRequest(records)!;
  writeRecord(project, `${engineRecords}/${intentPath}`, asked.intent);
  writeRecord(project, `${engineRecords}/${decisionsPath}`, asked.decisions);
  return asked;
}

/** The correction of a line that was found wrong in what a person approved. */
export function lineCorrection(records: string, found: FoundWrong): LineCorrection {
  const { intent, decisions } = personRequest(records)!;
  const { line, code, instead } = found;
  const id = correctionId(found, { intent, decisions });
  return { id, wrong: { line, code, instead }, intent, decisions };
}

/** Leaves the goal as the person approved it, since a job found the line to be right. */
export function refuseCorrection(place: EditPlace, found: FoundWrong): void {
  putBack(place);
  lineStands(place.records, found);
}

/** Asks the person again about the goal as it was, with the reason why it was not changed. */
export function refuseWish(place: EditPlace, reason: string): void {
  const asked = putBack(place);
  const refused = { said: asked.answer!.said, reason };
  writeDocument(requestPath(place.records), { ...asked, answer: null, refused });
}

/**
 * Whether a person has to say something before the engine can go on with the goal, as far as its
 * records in the folder `goals` tell: a question is open, or they did not say anything yet about
 * what they were asked. Once the goal, its intent, decisions or guards changed, the engine has to look first.
 */
export function needsPerson(repositoryRoot: string, goals: string, name: string): boolean {
  const records = join(goals, name);
  if (askedQuestions(records).some(({ answer }) => answer === null)) return true;
  const asked = personRequest(records);
  if (asked === null || asked.answer !== null) return false;
  return isShown(repositoryRoot, records, name, asked);
}

/** Whether the goal is still exactly what the person was asked about. */
function isShown(root: string, records: string, name: string, { key }: PersonRequest): boolean {
  const project = engineProject(records);
  const files = [intentPath, decisionsPath].map((path) => join(project, engineRecords, path));
  if (!files.every((path) => existsSync(path))) return false;
  return key === shownGoal({ repositoryRoot: root, project, records, name }).key;
}

/** What a person agreed to, by the harness's folder of records for each goal; null before that. */
export const approvedIn =
  (repositoryRoot: string, goals: string) =>
  (name: string): ApprovedGoal | null => {
    const records = join(goals, name);
    const asked = personRequest(records);
    if (asked?.answer?.goOn !== true || !isShown(repositoryRoot, records, name, asked)) return null;
    const { intent, decisions, shown } = asked;
    return { intent, decisions, criteria: criteriaOf(intent), proof: shown?.proof ?? null };
  };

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
