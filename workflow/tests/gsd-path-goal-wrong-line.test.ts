import { deepEqual, equal, match } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { runPersonCommand } from "../src/engine/person-commands.js";
import { personRequest } from "../src/engine/goal-approval.js";
import type { JobCall, Reply } from "./diagnosis-harness.js";
import { allProven } from "./goal-fixtures.js";
import { beside, first, second, writes } from "./gsd-path-build.js";
import { goalOfEngine, workflow } from "./gsd-path-goal-run.js";
import {
  decided,
  intentFile,
  intentReplies,
  leaves,
  shown,
  wrote,
} from "./gsd-path-intent-replies.js";
import { planFiles } from "./gsd-path-project.js";

const line = "no data shape";
const wrongLine = { line, code: "Core/XmlManager.cs has a shape.", instead: "one data shape" };
const stuck = (more: object): Reply => ({
  answer: { outcome: "stuck", summary: "It has one.", ...more },
});
const corrects = ({ prompt }: JobCall) => prompt.includes("The line that was found to be wrong");
/** The deciding job, which corrects the line. */
const correcting = (call: JobCall, attempt: number): Reply => {
  if (!corrects(call)) return intentReplies["goal-decide"]!(call, attempt);
  equal(call.prompt.includes(JSON.stringify(shown)), true);
  const text = readFileSync(join(call.workspace.folder, intentFile), "utf8");
  return leaves(call, { [intentFile]: text.replace(line, wrongLine.instead) }, decided);
};
const planned = (call: JobCall, files: Readonly<Record<string, string>>): Reply => {
  const { answer } = leaves(call, files) as { answer: object };
  return { answer: { ...answer, outcome: "planned" } };
};
const slice = planFiles([first, beside]);

test("a wrong line that a person approved is corrected, shown to them, and the plan goes on", async () => {
  const plans: string[] = [];
  let isWrong = true;
  const run = workflow({
    "goal-decide": correcting,
    "goal-plan": (call) => {
      plans.push(call.prompt);
      // The second planner finds nothing to change in the plan that lies there.
      return planned(call, plans.length === 1 ? slice : {});
    },
    "goal-dev": (call, attempt) => {
      if (!isWrong || call.prompt.includes(second)) return writes["goal-dev"]!(call, attempt);
      match(call.prompt, /only that person may change it[^]*fill wrongLine/);
      return stuck({ reason: "It has one.", askedTests: [], wrongLine });
    },
    "goal-audit": ({ prompt }) => ({ answer: allProven(prompt) }),
  });
  await run.thread();
  const approved = personRequest(run.records)!;
  run.say(true, "Go on.");
  run.kinds();
  const stopped = await run.thread();
  // No step is used up, and only the one job looks at the line. The guards stay.
  match(stopped.reason!, /waits for a person to look at it$/);
  deepEqual([stopped.needsPerson, stopped.steps], [true, []], run.lines.join("\n"));
  equal((await run.store.search(["goal-step", goalOfEngine.name])).length, 0);
  const kinds = run.kinds();
  deepEqual([kinds.at(-1), kinds.includes("goal-define")], ["goal-decide", false]);

  const asked = personRequest(run.records)!;
  const row = (says: string) => `| E1 | SC1 | none | dismissed | ${says} |`;
  const { code, instead } = wrongLine;
  deepEqual(asked.corrected, {
    foundBy: "task T001",
    code,
    was: [row(line)],
    now: [row(instead)],
  });
  equal(asked.answer, null);
  deepEqual(asked.guards!.guards, approved.guards!.guards);
  const said: string[] = [];
  const goals = join(run.records, "..");
  const desk = { goals, now: () => new Date(), log: (text: string) => void said.push(text) };
  runPersonCommand(["show", goalOfEngine.name], desk);
  match(said.join("\n"), /These lines are gone:\n {2}\| E1[^\n]*no data[^]*in their place:/);

  isWrong = false;
  run.say(true, "That is fine.");
  const goal = await run.thread();
  equal(goal.status, "met", run.lines.join("\n"));
  equal(goal.steps.length, 1);
  equal(plans.length, 2);
  match(plans[1]!, /none of its tasks is in the source[^]*no data shape[^]*one data shape/);
});

test("a line that is right stays, and the step is given up", async () => {
  const run = workflow({
    "goal-decide": (call, attempt) =>
      corrects(call)
        ? stuck({ summary: "The line is right.", ...wrote(), shown: null })
        : intentReplies["goal-decide"]!(call, attempt),
    "goal-plan": (_, attempt) => stuck({ wrongLine: attempt === 1 ? wrongLine : null }),
  });
  await run.thread();
  run.say(true, "Go on.");
  const { key } = personRequest(run.records)!;
  const goal = await run.thread();
  equal(goal.needsPerson, undefined);
  match(
    goal.steps[0]!.reason!,
    /knows no task: It has one\.\nThe approved line stays as it is: .*is right/,
  );
  const { answer, key: now } = personRequest(run.records)!;
  deepEqual([now, answer?.goOn], [key, true]);
});
