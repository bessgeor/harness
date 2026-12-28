import { deepEqual, equal, match, throws } from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { approvalGap } from "../src/engine/goal-approval.js";
import { runPersonCommand } from "../src/engine/person-commands.js";
import { keepShownFirst } from "../src/engine/shown-goal.js";
import { askQuestions, personAnswers } from "../src/engine/person-questions.js";
import { fixtureGoal } from "./goal-fixtures.js";
import { shown as first } from "./gsd-path-intent-replies.js";

const { name } = fixtureGoal;
const old = { question: "Keep old files?", why: "It adds a reader.", options: ["yes", "no"] };
const fast = { question: "Is speed a goal?", why: "It adds a measure.", options: ["no", "yes"] };

/** The commands over a folder in which the engine works on one goal. */
function desk() {
  const root = mkdtempSync(join(tmpdir(), "person-"));
  const goals = join(root, "goals");
  const records = join(goals, name);
  const run = (...args: string[]): string => {
    const lines: string[] = [];
    const now = () => new Date("2026-12-28T12:00:00.000Z");
    runPersonCommand(args, { goals, now, log: (line) => void lines.push(line) });
    return lines.join("\n");
  };
  const said = join(root, "said.json");
  return {
    root,
    records,
    run,
    answer: (answer: object) => {
      writeFileSync(said, JSON.stringify(answer));
      return run("answer", name, "--from", said);
    },
  };
}

test("questions are shown with what they change, and only the open ones", () => {
  const { records, run, answer } = desk();
  equal(run("list"), "No goal waits for a person.");
  askQuestions(records, [old, fast]);
  match(run("list"), new RegExp(`^${name} waits for answers to 2 questions\\.$`));
  match(run("show", name), /Keep old files\?[^]*adds a reader[^]*- yes \(recommended\)\n {2}- no/);
  const first = { question: old.question, answer: "Neither. Convert them." };
  match(answer({ answers: [first] }), /still waits for answers to 1 questions/);
  equal(run("show", name).includes(old.question), false);
  match(answer({ answers: [{ question: fast.question, answer: "no" }] }), /goes on when/);
  match(run("show", name), /does not wait/);
  deepEqual(personAnswers(records)[0], { ...first, date: "2026-12-28" });
});

test("an answer to no open question changes nothing", () => {
  const { records, answer } = desk();
  askQuestions(records, [old, fast]);
  const good = { question: old.question, answer: "no" };
  const other = { question: "Which color?", answer: "Blue." };
  throws(() => answer({ answers: [good, other] }), /No open question reads: Which color/);
  throws(() => answer({ answers: [good, good] }), /answered twice/);
  deepEqual(personAnswers(records), []);
  answer({ answers: [good] });
  throws(() => answer({ answers: [good] }), /No open question/);
});

test("a goal is shown whole, and the person's words let the engine go on", () => {
  const { root, records, run, answer } = desk();
  const write = (folder: string, file: string, text: string) => {
    mkdirSync(join(root, folder), { recursive: true });
    writeFileSync(join(root, folder, file), text);
  };
  write("workflow/goals", `${name}.json`, JSON.stringify(fixtureGoal));
  write(".project/intent", "INTENT.md", "# Intent\n\nOne thing.\n");
  write(".project/research", "SYNTHESIS.md", "# Synthesis\n\nThis way.\n");
  keepShownFirst(records, first);
  const gap = () => approvalGap({ repositoryRoot: root, project: root, records, name });
  match(gap()!, /waits for a person/);
  match(run("list"), /waits for a look at the goal/);
  const shown = run("show", name);
  for (const text of [
    fixtureGoal.title,
    fixtureGoal.statements[0]!.says,
    "Not the own reader: It loses the order.",
    "Kept by: The build measures it again.",
    "One thing.",
    "This way.",
  ])
    equal(shown.includes(text), true, text);
  const key = /names the key (\w+)/.exec(shown)![1]!;
  throws(() => answer({ key: "0", goOn: true, said: "Go on." }), /Show it again/);
  match(answer({ key, goOn: true, said: "Go on." }), /goes on when/);
  equal(gap(), null);
});

test("a command that is not one is refused, as is a goal without records", () => {
  const { records, run } = desk();
  throws(() => run("show", name), /no records of a goal/);
  askQuestions(records, [old]);
  throws(() => run("show", ".."), /no records of a goal/);
  throws(() => run("answer", name), /Unknown arguments[^]*npm run person/);
  throws(() => run(), /Unknown arguments/);
  match(run("--help"), /--from <file>/);
});
