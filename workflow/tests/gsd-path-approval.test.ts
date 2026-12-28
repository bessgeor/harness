import { deepEqual, equal, match, throws } from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { answerRequest, approvalGap, personRequest } from "../src/engine/goal-approval.js";
import { readTasks } from "../src/engine/engine-files.js";
import { after, build, first } from "./gsd-path-build.js";
import { fixtureGoal } from "./goal-fixtures.js";

const intentFile = ".project/intent/INTENT.md";
const decisionsFile = ".project/research/SYNTHESIS.md";
const own = `workflow/goals/${fixtureGoal.name}.json`;

/** A folder with a goal, its intent and its decisions, that nobody was asked about. */
function decidedGoal() {
  const root = mkdtempSync(join(tmpdir(), "goal-approval-"));
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const keep = (goal: object) => write(own, `${JSON.stringify(goal, null, 2)}\n`);
  write(intentFile, "# Intent\n\nOne thing.\n");
  write(decisionsFile, "# Synthesis\n\nThis way.\n");
  keep(fixtureGoal);
  const records = join(root, "records");
  const place = { repositoryRoot: root, project: root, records, name: fixtureGoal.name };
  const gap = () => approvalGap(place);
  const say = (goOn: boolean, said: string, key = personRequest(records)!.key) =>
    answerRequest(records, key, { goOn, said, at: "2026-12-28T12:00:00.000Z" });
  return { write, keep, gap, say, request: () => personRequest(records) };
}

test("a person is asked with the goal, its intent and its decisions, and the harness waits", () => {
  const { gap, say, request } = decidedGoal();
  equal(request(), null);
  match(gap()!, /waits for a person/);
  const { title, statements, intent, decisions, answer } = request()!;
  deepEqual([title, statements.length, answer], [fixtureGoal.title, 1, null]);
  match(intent + decisions, /One thing[^]*This way/);
  match(gap()!, /waits for a person/);
  say(true, "Go on.");
  equal(gap(), null);
  equal(request()!.answer!.said, "Go on.");
});

test("an answer holds for exactly what the person saw", () => {
  const { write, keep, gap, say, request } = decidedGoal();
  gap();
  const first = request()!.key;
  say(true, "Go on.");
  write(intentFile, "# Intent\r\n\r\nOne thing.\r\n");
  equal(gap(), null);
  const changes = [
    () => write(intentFile, "# Intent\n\nTwo things.\n"),
    () => write(decisionsFile, "# Synthesis\n\nThat way.\n"),
    () => keep({ ...fixtureGoal, notes: [...fixtureGoal.notes, "One more."] }),
  ];
  for (const change of changes) {
    change();
    match(gap()!, /waits for a person/);
    throws(() => say(true, "To the old one.", first), /changed since the person saw it/);
    say(true, "Go on with this, too.");
    equal(gap(), null);
  }
});

test("a person who wants another goal is heard, and nothing is built", () => {
  const { write, gap, say } = decidedGoal();
  gap();
  say(false, "Leave the options out.");
  match(gap()!, /changed: Leave the options out/);
  write(intentFile, "# Intent\n\nOne thing without the options.\n");
  match(gap()!, /waits for a person/);
});

test("a goal that changed stops the build before the next wave until a person agrees", async () => {
  let gap: string | null = null;
  let asked = 0;
  const run = await build([first, { ...after, id: "T002" }], undefined, {}, undefined, () => {
    const now = gap;
    // The first wave starts with an approval; whatever comes after it finds the goal changed.
    if (++asked === 1) gap = "the goal changed";
    return now;
  });
  const end = await run.start();
  deepEqual([end.built, end.reason, end.needsApproval], [null, "the goal changed", true]);
  deepEqual(
    readTasks(run.project).map((task) => task.status),
    ["done", "pending"],
  );
  const jobs = run.kinds().length;
  gap = null;
  asked = 1;
  const again = await run.start();
  deepEqual([again.reason, again.needsApproval], [null, false]);
  equal(run.kinds().length > jobs, true);
  equal(
    readTasks(run.project).every((task) => task.status === "done"),
    true,
  );
});
