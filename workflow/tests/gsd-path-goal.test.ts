import { deepEqual, equal, match } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { answerRequest, personRequest } from "../src/engine/goal-approval.js";
import type { SourceGoal } from "../src/goal/goal-file.js";
import type { GoalDocument } from "../src/goal/goal-report.js";
import { addBlock, counting } from "./block-fixtures.js";
import { repository, scratch } from "./diagnosis-fixtures.js";
import { diagnosisHarness, FakeAgents, twoClusters, type JobCall } from "./diagnosis-harness.js";
import {
  FakeGoalHost,
  fixtureGoal,
  goalOptions,
  goalReply,
  type GoalReplies,
} from "./goal-fixtures.js";
import { after, first, second, third, writes } from "./gsd-path-build.js";
import {
  decisionsFile,
  decided,
  intentFile,
  guardsFor,
  harm,
  intentReplies,
  loads,
  leaves,
  looksForGuards,
  wrote,
} from "./gsd-path-intent-replies.js";
import { planFiles } from "./gsd-path-project.js";
import { FakeRepairHost } from "./repair-fixtures.js";
import { FakeWideningHost } from "./widening-fixtures.js";

const goalOfEngine: SourceGoal = { ...fixtureGoal, engine: "gsd-path" };
const slice = planFiles([first, { ...after, id: "T002" }]);

/** A workflow whose goal is planned and built by GSD Path, in a repository with an origin. */
function workflow(replies: GoalReplies = {}, prepare: (project: string) => void = () => {}) {
  const sources = repository();
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", sources, ...args], { encoding: "utf8" }).trim();
  mkdirSync(join(sources, "workflow", "goals"), { recursive: true });
  const file = join(sources, "workflow", "goals", `${goalOfEngine.name}.json`);
  writeFileSync(file, JSON.stringify(goalOfEngine));
  prepare(sources);
  git("add", "-A");
  git("commit", "-q", "-m", "clean");
  const origin = join(scratch("goal-origin-"), "origin.git");
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin]);
  git("remote", "add", "origin", origin);
  git("push", "-q", "origin", "HEAD:main");
  const agents = new FakeAgents(
    goalReply({
      ...intentReplies,
      ...writes,
      "goal-plan": (call) => {
        const { answer } = leaves(call, slice) as { answer: object };
        return { answer: { ...answer, outcome: "planned" } };
      },
      ...replies,
    }),
  );
  const run = diagnosisHarness({
    spots: twoClusters.slice(0, 1),
    retakeDrops: ["d-0000000000000100"],
    repository: sources,
    // As in a real project, whose records lie in its own folder.
    root: join(sources, "out"),
    agents,
    repair: { deadlineMinutes: 60, host: (root) => new FakeRepairHost(root) },
    widening: {
      host: (root, names) =>
        new FakeWideningHost(root, names, {
          build: ({ source }) => {
            const manager = join(source, "Core", "XmlManager.cs");
            const text = existsSync(manager) ? readFileSync(manager, "utf8") : "";
            return text.includes("unbuildable") ? 1 : 0;
          },
        }),
    },
    goal: {
      options: { ...goalOptions, file: goalOfEngine, steps: 2 },
      coverage: {
        measure: () => Promise.reject(new Error("nothing is covered here")),
        compare: () => Promise.reject(new Error("nothing is compared here")),
      },
      host: (widening, folder) => new FakeGoalHost(widening, folder),
    },
  });
  const records = join(run.root, "engine-goals", goalOfEngine.name);
  const threads: string[] = [];
  return {
    ...run,
    git,
    records,
    /** Runs one more thread, and returns its goal. */
    thread: async (): Promise<GoalDocument> => {
      const from = run.lines.length;
      await run.start();
      threads.push(/Thread (wf-\S+):/.exec(run.lines.slice(from).join("\n"))![1]!);
      const path = join(run.root, "threads", threads.at(-1)!, "goal.json");
      return JSON.parse(readFileSync(path, "utf8")) as GoalDocument;
    },
    kinds: () => agents.calls.splice(0).map((call) => call.kind),
    say: (goOn: boolean, said: string) =>
      answerRequest(records, personRequest(records)!.key, {
        goOn,
        said,
        at: "2026-12-28T12:00:00.000Z",
      }),
  };
}

/** A guard that counts a word in a file of the app. */
const words = {
  area: "costs",
  name: "words",
  about: "The code stays short.",
  why: "Moved code repeats itself.",
  count: { block: "words", measure: '{"word":"extra"}', number: "words.found", better: "less" },
  test: null,
  taken: "task",
  harm: harm("extra"),
};

test("a goal goes from its text to the merged change, with one stop for a person", async () => {
  let sentBack = 0;
  const run = workflow(
    {
      "goal-define": (call, attempt) =>
        looksForGuards(call)
          ? guardsFor(call, [loads, words])
          : intentReplies["goal-define"]!(call, attempt),
      "goal-dev": (call, attempt) => {
        const isHarmed = call.prompt.includes("it was 0 at the goal's start, and it is 1 now");
        if (isHarmed) sentBack++;
        const reply = writes["goal-dev"]!(call, attempt);
        const path = join(call.workspace.folder, first.files![0]!);
        if (call.prompt.includes(first.files![0]!) && existsSync(path)) {
          const text = readFileSync(path, "utf8").replaceAll("// extra\r\n", "");
          writeFileSync(path, isHarmed ? text : `${text}// extra\r\n`);
        }
        return reply;
      },
    },
    (project) => addBlock(project, "words", "measure", counting(first.files![0]!)),
  );
  const waiting = await run.thread();
  equal(waiting.status, "unmet", run.lines.join("\n"));
  match(waiting.reason!, /waits for a person to look at it/);
  deepEqual([waiting.steps.length, waiting.needsPerson], [0, true]);
  deepEqual(
    new Set(run.kinds()),
    new Set(["goal-inspect", "goal-define", "goal-research", "goal-decide"]),
  );
  // Another thread asks no job and no person again.
  match((await run.thread()).reason!, /waits for a person/);
  deepEqual(run.kinds(), []);

  const { guards, today, noticed, open, cheats } = personRequest(run.records)!.guards!;
  deepEqual([guards.length, open.length, cheats.length], [2, 6, 1]);
  deepEqual([today, noticed.words], [{ words: 0 }, "It writes extra."]);

  run.say(true, "Go on.");
  const before = run.git("rev-parse", "HEAD");
  const goal = await run.thread();
  deepEqual([goal.status, goal.needsPerson], ["met", undefined], run.lines.join("\n"));
  const [step] = goal.steps;
  deepEqual([goal.steps.length, step!.outcome, step!.before, step!.after], [1, "promoted", 1, 0]);
  // The task that wrote the word was sent back, and the first number stays for later threads.
  equal(sentBack, 1);
  const [kept] = await run.store.search(["goal-guard", goalOfEngine.name]);
  equal(kept!.value.value, 0);
  const calls = run.agents.calls.map(({ kind, prompt }) => ({ kind, prompt }));
  deepEqual(
    calls.slice(0, 2).map(({ kind }) => kind),
    ["goal-plan", "goal-challenge"],
  );
  for (const kind of ["goal-plan", "goal-dev", "goal-review"])
    match(
      calls.find((call) => call.kind === kind)!.prompt,
      /- loads: The model still loads\.[^]*- Hide the XML/,
    );
  run.kinds();
  // Both tasks are in the repository, as one step and without the engine's records.
  const files = run.git("diff", "--name-only", before, "HEAD").split("\n");
  deepEqual([files.includes(first.files![0]!), files.includes(third)], [true, true]);
  equal(
    files.some((path) => path.startsWith(".project")),
    false,
  );
  equal(existsSync(join(run.sourceRepository, second)), false);
});

test("a goal without a plan ends the thread, and the next one plans again", async () => {
  const run = workflow({
    "goal-plan": () => ({ answer: { outcome: "stuck", summary: "Nothing is small enough." } }),
  });
  await run.thread();
  run.kinds();
  run.say(true, "Go on.");
  const goal = await run.thread();
  match(goal.reason!, /no next step was found: .*Nothing is small enough\./);
  const [step] = goal.steps;
  deepEqual([step!.outcome, step!.stage, goal.needsPerson], ["rejected", "plan", undefined]);
  // The next thread plans again, and defines nothing again.
  await run.thread();
  deepEqual(run.kinds(), ["goal-plan", "goal-plan"]);
});

test("what a person wants changed is worked in, and they are asked again", async () => {
  const wants = (call: JobCall) => /What the person said[^\n]*\n(.+)/.exec(call.prompt)?.[1];
  const run = workflow({
    "goal-decide": (call, attempt) => {
      const said = wants(call);
      if (said === undefined) return intentReplies["goal-decide"]!(call, attempt);
      if (said.includes("two goals"))
        return {
          answer: { outcome: "stuck", summary: "SC1 is the goal's.", ...wrote(), shown: null },
        };
      const read = (path: string) => readFileSync(join(call.workspace.folder, path), "utf8");
      return leaves(call, { [decisionsFile]: `${read(decisionsFile)}\n${said}\n` }, decided);
    },
  });
  await run.thread();
  run.kinds();
  const shown = personRequest(run.records)!;
  run.say(false, "Leave the options out.");
  const changed = await run.thread();
  match(changed.reason!, /waits for a person to look at it$/);
  equal(changed.needsPerson, true);
  // The guards were found for the decisions as they were, so they are looked for again.
  deepEqual(run.kinds(), ["goal-decide", "goal-define"]);
  const second = personRequest(run.records)!;
  deepEqual([second.intent, second.answer], [shown.intent, null]);
  match(second.decisions, /"Leave the options out\."/);

  // One that no job may work in goes back to the person, with the goal as they saw it.
  run.say(false, "Make it two goals.");
  match((await run.thread()).reason!, /since their change was not made: .*SC1 is the goal's\./);
  deepEqual(run.kinds(), ["goal-decide"]);
  const third = personRequest(run.records)!;
  deepEqual([third.key, third.answer], [second.key, null]);
  equal(third.refused!.said, "Make it two goals.");
  await run.thread();
  deepEqual(run.kinds(), []);

  run.say(true, "Then go on.");
  equal((await run.thread()).status, "met", run.lines.join("\n"));
  equal(run.kinds().includes("goal-decide"), false);
});

test("a guard that can protect nothing is sent back, three times at most", async () => {
  const counted = (number: string, more: object = {}) => ({
    area: "costs",
    name: "words",
    about: "The code stays short.",
    why: "Moved code repeats itself.",
    count: { block: "words", measure: '{"word":"extra"}', number, better: "less", ...more },
    test: null,
    taken: "task",
    harm: harm("extra"),
  });
  const answers = [
    [counted("words.found", { block: "guess" })],
    [counted("words.chance")],
    [
      {
        ...counted("words.found"),
        count: null,
        test: { project: "tests/Unit.csproj", name: "No.Such.Test" },
      },
    ],
  ];
  let asked = 0;
  const prompts: string[] = [];
  const run = workflow(
    {
      "goal-define": (call, attempt) => {
        if (!looksForGuards(call)) return intentReplies["goal-define"]!(call, attempt);
        prompts.push(call.prompt);
        return guardsFor(call, answers[asked++]);
      },
    },
    (project) =>
      addBlock(
        project,
        "words",
        "measure",
        `
        say({ output: { words: { found: [], chance: process.hrtime.bigint().toString().length + Math.random() } } });`,
      ),
  );
  match((await run.thread()).reason!, /guards was refused 3 times: .*No\.Such\.Test/);
  match(prompts[1]!, /there is no block guess that counts/);
  match(prompts[2]!, /words was \S+ and then \S+ on the same source, so it varies/);
  equal(personRequest(run.records), null);
  // The next thread looks for them again, and is told why the last one gave up.
  answers.push([]);
  equal((await run.thread()).needsPerson, true);
  equal(prompts.length, 4);
  match(prompts[3]!, /guards was refused 3 times: /);
});

test("a guard that misses the harm it is there for is sent back, and nothing of a trial is left", async () => {
  const answers = [
    harm("other"),
    harm("extra", "class Gone {}"),
    harm("extra", "x", "tests/Unit.cs"),
  ];
  const prompts: string[] = [];
  const run = workflow(
    {
      "goal-define": (call, attempt) => {
        if (!looksForGuards(call)) return intentReplies["goal-define"]!(call, attempt);
        prompts.push(call.prompt);
        return guardsFor(call, [{ ...words, harm: answers[prompts.length - 1]! }]);
      },
    },
    (project) => addBlock(project, "words", "measure", counting("Core/XmlManager.cs")),
  );
  const { reason } = await run.thread();
  match(prompts[1]!, /words: it is 0 with the harm \\?"It writes other\.\\?" and 0 without/);
  match(prompts[2]!, /the text to replace is 0 times in Core\/XmlManager\.cs, not once/);
  match(reason!, /tests\/Unit\.cs belongs to a test project/);
  equal(personRequest(run.records), null);
  equal(run.git("worktree", "list").includes("harm-words"), false);
  equal(run.git("show", "HEAD:Core/XmlManager.cs"), "class XmlManager {}");
});

test("a harm that does not build shows nothing, for a count and for a test", async () => {
  const prompts: string[] = [];
  const broken = { harm: harm("unbuildable extra") };
  const run = workflow(
    {
      "goal-define": (call, attempt) => {
        if (!looksForGuards(call)) return intentReplies["goal-define"]!(call, attempt);
        prompts.push(call.prompt);
        if (prompts.length > 1) return guardsFor(call);
        return guardsFor(call, [
          { ...words, ...broken },
          { ...loads, ...broken },
        ]);
      },
    },
    (project) => addBlock(project, "words", "measure", counting("Core/XmlManager.cs")),
  );
  match((await run.thread()).reason!, /waits for a person/);
  match(prompts[1]!, /words: its harm does not build[^]*loads: its harm does not build: CS1002/);
});
