import { deepEqual, equal, match } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { QuotaWaiter } from "../src/diagnosis/quota-waiter.js";
import type { PersonWish } from "../src/engine/goal-approval.js";
import { DecidedSchema, validateDecided } from "../src/goal/intent-schemas.js";
import { defineGoal } from "../src/engine/intent-loop.js";
import { answerQuestions, askedQuestions } from "../src/engine/person-questions.js";
import { assignments, researchHandoff, researchQuestions } from "../src/engine/research-handoff.js";
import { createScratchFolder } from "../src/host/scratch-folder.js";
import type { JobCall, Reply } from "./diagnosis-harness.js";
import { fixtureGoal, type GoalReplies } from "./goal-fixtures.js";
import {
  audit,
  auditFile,
  decisionsFile,
  askedOf,
  decided,
  evidence,
  found,
  intent,
  intentFile,
  intentReplies,
  leaves,
  mapFile,
  plain,
  shown,
  usual,
  usualResearch,
  wrote,
} from "./gsd-path-intent-replies.js";
import { decidedFiles, newBeside } from "./gsd-path-project.js";
import { wave } from "./gsd-path-wave.js";

const question = { question: "Keep old files?", why: "It adds a reader.", options: ["yes", "no"] };
const asks = {
  answer: { outcome: "ask", summary: "One is open.", questions: [question], research: [] },
};

/** A new goal, and its way to a person's approval by a harness that may be started again. */
async function goal(replies: GoalReplies = {}) {
  const calls: JobCall[] = [];
  const run = await wave(
    Object.fromEntries(
      Object.entries({ ...intentReplies, ...replies }).map(([kind, reply]) => [
        kind,
        (call: JobCall, attempt: number) => {
          calls.push(call);
          return reply(call, attempt);
        },
      ]),
    ),
  );
  writeFileSync(join(run.folder, "README.md"), "# A model\n");
  execFileSync("git", ["-C", run.folder, "add", "README.md"]);
  execFileSync("git", ["-C", run.folder, "commit", "-q", "-m", "readme"]);
  const { engine, project } = await newBeside(run.folder, run.root);
  const waits: number[] = [];
  const dependencies = {
    ...run.dependencies,
    engine,
    agents: () => run.agents,
    createScratchFolder,
    quota: new QuotaWaiter("test", async (time) => void waits.push(time)),
  };
  const { threadId, options, goal: state } = run.shared;
  const records = join(run.root, "intent");
  const read = (path: string) => readFileSync(join(project, path), "utf8");
  return {
    calls,
    waits,
    read,
    project,
    kinds: run.kinds,
    phase: () => /^phase: (\S+)\nstatus: (\S+)/m.exec(read(".project/STATE.md"))!.slice(1),
    say: (answer: string) =>
      answerQuestions(records, [{ question: question.question, answer }], "2026-12-27"),
    asked: () => askedQuestions(records).map(({ question, answer }) => [question, answer]),
    define: (wish: PersonWish | null = null) =>
      defineGoal(
        dependencies,
        {
          threadId,
          options,
          goal: fixtureGoal,
          assessment: state.assessment!,
          report: "{}",
          project,
          records,
        },
        new AbortController().signal,
        wish,
      ),
  };
}

test("a new goal is inspected, defined, researched and decided, and stops for the approval", async () => {
  const run = await goal();
  const end = await run.define();
  equal(end.reason, null);
  deepEqual(end.questions, []);
  equal(end.jobs.length, 7);
  deepEqual(run.phase(), ["decide", "done"]);
  match(run.read(".project/STATE.md"), /^milestone: plain-model$/m);
  // The records name the project, not the copy that a job worked in.
  equal(run.read(auditFile).includes(`Repo root: ${run.project}\n`), true);
  // The decisions took the answered question out of the intent.
  equal(run.read(intentFile).includes("[RESEARCH]"), false);
  deepEqual(
    run.calls.filter((call) => call.web).map((call) => call.kind),
    ["goal-research", "goal-research", "goal-research"],
  );
  // Run again, it does nothing.
  equal((await run.define()).reason, null);
  equal(run.calls.length, 7);
});

test("a question waits for a person's answer, which the next job gets", async () => {
  const run = await goal({
    "goal-define": (call, attempt) =>
      attempt === 1 ? asks : leaves(call, { [intentFile]: usual }, wrote(usualResearch)),
  });
  const first = await run.define();
  deepEqual(first.questions, [question]);
  match(first.reason!, /wait for an answer: 1/);
  deepEqual(run.phase(), ["define", "active"]);
  await run.define();
  equal(run.calls.length, 3);
  // Asked again, the question lies there once.
  deepEqual(run.asked(), [[question.question, null]]);
  run.say("No, never.");
  equal((await run.define()).reason, null);
  match(run.calls[3]!.prompt, /No, never\./);
  // Nothing else was open, so only what every goal asks was researched.
  deepEqual(run.kinds(), [
    "goal-inspect",
    "goal-inspect",
    "goal-define",
    "goal-define",
    "goal-research",
    "goal-research",
    "goal-decide",
  ]);
});

test("what a gate refuses is done again, and only that", async () => {
  const run = await goal({
    "goal-inspect": (call, attempt) =>
      call.prompt.includes("frozen inventory") && !call.prompt.includes("sent back")
        ? leaves(call, { [auditFile]: audit(call).replace("- README.md\n", "") })
        : call.prompt.includes("Map the code") && !call.prompt.includes("sent back")
          ? leaves(call, { [mapFile]: "# Evidence — codebase\n" })
          : intentReplies["goal-inspect"]!(call, attempt),
    "goal-research": (call, attempt) =>
      call.prompt.includes("this goal: pitfalls") && !call.prompt.includes("sent back")
        ? leaves(call, { [evidence("pitfalls")]: "nothing" })
        : intentReplies["goal-research"]!(call, attempt),
  });
  equal((await run.define()).reason, null);
  deepEqual(run.kinds(), [
    ...["goal-inspect", "goal-inspect", "goal-inspect", "goal-inspect", "goal-define"],
    ...["goal-research", "goal-research", "goal-research", "goal-research", "goal-decide"],
  ]);
  equal(
    run.calls.slice(2, 4).some(({ prompt }) => /not audited: README\.md/.test(prompt)),
    true,
  );
  match(run.calls[8]!.prompt, /this goal: pitfalls/);
});

test("every fault of the research goes back at once, and what the harness knows it writes", async () => {
  const run = await goal({
    "goal-research": (call) => {
      const dimension = /this goal: (\w+)/.exec(call.prompt)![1]!;
      const text = found(dimension, askedOf(call));
      if (call.prompt.includes("sent back")) return leaves(call, { [evidence(dimension)]: text });
      // Copied with the tag that the questions have in the intent, as real models did.
      const tagged = text
        .replace("Questions assigned: ", "Questions assigned: [RESEARCH] ")
        .replaceAll(/^- (?=.+ → )/gm, "- [RESEARCH] ");
      const unsure = tagged.replace("**: high", "**: high, as two sources say so");
      return leaves(call, { [evidence(dimension)]: dimension === "similar" ? tagged : unsure });
    },
  });
  equal((await run.define()).reason, null);
  const research = run.calls.filter(({ prompt }) => prompt.includes("Research one dimension"));
  const names = research.map(({ prompt }) => /this goal: (\w+)/.exec(prompt)![1]);
  // The stack and the pitfalls once more, both in the second try.
  deepEqual(names.slice(3).sort(), ["pitfalls", "stack"]);
  match(research[3]!.prompt, /evidence-pitfalls\.md finding has invalid Confidence/);
  match(research[3]!.prompt, /evidence-stack\.md finding has invalid Confidence/);
});

test("an intent that stays wrong ends the work, as does an answered question asked again", async () => {
  const wrong = await goal({
    "goal-define": (call, attempt) =>
      attempt === 1
        ? leaves(call, { [intentFile]: intent }, wrote())
        : leaves(call, { [intentFile]: usual.replace(/\| N1 .*\n/, "") }, wrote(usualResearch)),
  });
  const end = await wrong.define();
  match(end.reason!, /define was refused 3 times: GSD Path's check failed/);
  match(wrong.calls[3]!.prompt, /3 questions tagged \[RESEARCH\]/);
  deepEqual(wrong.phase(), ["define", "active"]);
  const again = await goal({ "goal-define": () => asks });
  equal((await again.define()).questions.length, 1);
  again.say("No.");
  match((await again.define()).reason!, /every question you asked has its answer/);
});

const kindOf = { inspect: "goal-inspect", research: "goal-research" } as const;
for (const phase of ["inspect", "define", "research", "decide"] as const)
  test(`a phase that gave up is done again by the next thread: ${phase}`, async () => {
    const kind =
      phase in kindOf ? kindOf[phase as keyof typeof kindOf] : (`goal-${phase}` as const);
    let isMended = false;
    const run = await goal({
      [kind]: (call: JobCall, attempt: number) => {
        const reply = intentReplies[kind]!(call, attempt);
        const { folder } = call.workspace;
        const dimension = /this goal: (\w+)/.exec(call.prompt)?.[1];
        const file = {
          inspect: call.prompt.includes("Map the code") ? mapFile : null,
          define: intentFile,
          research: dimension === "stack" ? evidence(dimension) : null,
          decide: decisionsFile,
        }[phase];
        if (!isMended && file !== null) writeFileSync(join(folder, file), "nothing\n");
        return reply;
      },
    });
    match((await run.define()).reason!, new RegExp(`^${phase} was refused 3 times: `));
    deepEqual(run.phase(), [phase, "active"]);
    // It gives up again with new tries, which the loop's own limit on threads ends.
    match((await run.define()).reason!, new RegExp(`^${phase} was refused 3 times: `));
    const before = run.calls.length;
    isMended = true;
    equal((await run.define()).reason, null);
    deepEqual(run.phase(), ["decide", "done"]);
    // Only the file at fault and what comes after it, told what was wrong with it.
    const all = ["goal-inspect", "goal-define", ...Array(3).fill("goal-research"), "goal-decide"];
    const left = { inspect: 0, define: 1, research: 4, decide: 5 }[phase];
    deepEqual(run.kinds().slice(before), all.slice(left));
    const reason =
      phase === "research" ? "GSD Path's check failed" : `${phase} was refused 3 times`;
    match(run.calls[before]!.prompt, new RegExp(`sent back[^]*${reason}`));
  });

test("every goal asks for what lies outside the project, and its proof covers each criterion", async () => {
  const run = await goal({
    "goal-define": (call, attempt) =>
      attempt === 1
        ? leaves(call, { [intentFile]: plain }, wrote())
        : intentReplies["goal-define"]!(call, attempt),
    "goal-decide": (call, attempt) =>
      attempt === 1
        ? leaves(
            call,
            { [decisionsFile]: decidedFiles[decisionsFile]!, [intentFile]: plain },
            { ...decided, shown: { ...shown, proof: [...shown.proof, shown.proof[0]] } },
          )
        : intentReplies["goal-decide"]!(call, attempt),
  });
  equal((await run.define()).reason, null);
  const [, , , define, , , , , decide] = run.calls;
  match(define!.prompt, /the intent does not ask: \[RESEARCH\] Which tools, libraries/);
  match(decide!.prompt, /shown\.proof has \d items for \d success criteria/);
  equal(run.kinds().filter((kind) => kind === "goal-research").length, 3);
});

test("decisions without an option from outside are refused, as is an answer without them", () => {
  const written = { outcome: "written", summary: "Done.", ...decided } as const;
  const valid = DecidedSchema.parse(written);
  deepEqual(validateDecided(valid), []);
  const decisions = valid.shown!.decisions.map((item) => ({ ...item, outside: false }));
  match(validateDecided({ ...valid, shown: { ...valid.shown!, decisions } })[0]!, /from outside/);
  match(validateDecided({ ...valid, shown: null })[0]!, /shown belongs/);
});

test("a usage limit keeps the finished work of the other jobs", async () => {
  const limit: Reply = { failure: { kind: "quota_exhausted", message: "limit" } };
  let limits = 0;
  const run = await goal({
    "goal-research": (call, attempt) =>
      call.prompt.includes("this goal: pitfalls") && limits++ === 0
        ? limit
        : intentReplies["goal-research"]!(call, attempt),
  });
  equal((await run.define()).reason, null);
  equal(run.waits.length, 1);
  equal(run.kinds().filter((kind) => kind === "goal-research").length, 4);
  equal(existsSync(join(run.project, evidence("stack"))), true);
});

test("a handoff keeps any question as it is written", () => {
  const asked = ["Is `a` or ``b`` right?", "Plain?"];
  const text = asked.map((item) => `- [RESEARCH] ${item}`).join("\r\n");
  deepEqual(researchQuestions(text), asked);
  const read = assignments(researchHandoff(asked, [["stack"], ["stack", "domain"]]));
  deepEqual(read, { domain: ["Plain?"], stack: asked, pitfalls: [], similar: [] });
});

test("a person's wish may bring a question, and has to change something", async () => {
  const isWish = (call: JobCall) => call.prompt.includes("What the person said");
  let wishes = 0;
  const run = await goal({
    "goal-decide": (call, attempt) => {
      if (!isWish(call)) return intentReplies["goal-decide"]!(call, attempt);
      wishes++;
      if (wishes === 1) return { answer: { ...asks.answer, shown: null } };
      const read = (path: string) => readFileSync(join(call.workspace.folder, path), "utf8");
      const more = wishes === 2 ? "" : "\nWithout the options.\n";
      return leaves(call, { [decisionsFile]: read(decisionsFile) + more }, decided);
    },
  });
  await run.define();
  const shown = { intent: run.read(intentFile), decisions: run.read(decisionsFile) };
  const wish = { id: "0123456789ab", said: "Leave the options out.", ...shown };
  const first = run.calls.length;
  deepEqual((await run.define(wish)).questions, [question]);
  deepEqual((await run.define(wish)).questions, [question]);
  equal(run.calls.length, first + 1);
  run.say("No, never.");
  equal((await run.define(wish)).reason, null);
  // The one that left everything as it was went back, and nothing was researched again.
  deepEqual(run.kinds().slice(first), ["goal-decide", "goal-decide", "goal-decide"]);
  match(run.calls[first + 1]!.prompt, /No, never\./);
  match(run.calls[first + 2]!.prompt, /neither file differs/);
  match(run.read(decisionsFile), /Without the options/);
  deepEqual(run.phase(), ["decide", "done"]);
  // Done once, it is not done again, and another wish is another piece of work.
  equal((await run.define(wish)).reason, null);
  equal(run.calls.length, first + 3);
});
