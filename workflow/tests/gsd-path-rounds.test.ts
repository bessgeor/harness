import { deepEqual, equal, match, notEqual, rejects } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { TaskRequest } from "../src/engine/task-desk.js";
import { codeTreeOfFiles, findProof } from "../src/engine/proofs.js";
import { changed, goalReply, passedTests, revise } from "./goal-fixtures.js";
import { file, good, wave } from "./gsd-path-wave.js";

const placed = ({ folder }: TaskRequest) => readFileSync(join(folder, file), "utf8");

test("a task is written, checked and reviewed, and its change is put into the engine's folder", async () => {
  const run = await wave({
    "goal-review": (_call, attempt) => ({
      answer: attempt === 1
        ? revise("Say why.")
        : { verdict: "approve", summary: "It holds.", findings: [] },
    }),
    "goal-dev": (call, attempt) => changed({ [file]: `${good}// ${attempt}\r\n` })(call),
  });
  const request = run.request();
  const { end, text } = await run.build(request);
  equal(end, "ready", text);
  match(text, /^2 rounds, 2 reviews\. The model no longer loads itself\.$/);
  deepEqual(run.kinds(), ["goal-dev", "goal-review", "goal-dev", "goal-review"]);
  equal(placed(request), `${good}// 2\r\n`);
  // Nothing is staged: the engine commits what it finds.
  const status = execFileSync("git", ["status", "--porcelain"], { cwd: request.folder });
  equal(status.toString("utf8"), ` M ${file}\n`);
  // The engine's own check finds the proof of exactly this code.
  equal(findProof(run.proofs, "task", codeTreeOfFiles(request.folder))?.of, "task T001");
});

test("a task that was stopped goes on after its last finished round", async () => {
  const run = await wave({
    "goal-review": (_call, attempt) =>
      attempt === 1
        ? { hang: true }
        : { answer: { verdict: "approve", summary: "It holds.", findings: [] } },
  });
  const request = run.request();
  const stop = new AbortController();
  const stopped = run.build(request, stop.signal);
  while (!run.kinds().includes("goal-review")) await new Promise((next) => setTimeout(next, 10));
  stop.abort();
  await rejects(stopped);
  equal(existsSync(join(request.folder, "Core", "XmlManager.cs")), true);
  notEqual(placed(request), good);

  equal((await run.build(request)).end, "ready");
  deepEqual(run.kinds(), ["goal-dev", "goal-review", "goal-review"]);
  equal(placed(request), good);

  // Killed after its end, before the engine took it in: nothing is paid for again.
  const again = run.request();
  equal((await run.build(again)).end, "ready");
  equal(run.kinds().length, 3);
  equal(placed(again), good);
});

test("after a stop, the work goes on upon what landed meanwhile, or starts over when it clashes", async () => {
  for (const [path, text, kinds] of [
    ["Core/Other.cs", "class Other { }\r\n", ["goal-dev", "goal-review", "goal-review"]],
    [file, "class XmlManager { int other; }", ["goal-dev", "goal-review", "goal-dev", "goal-review"]],
  ] as const) {
    const run = await wave({
      "goal-review": (_call, attempt) =>
        attempt === 1
          ? { hang: true }
          : { answer: { verdict: "approve", summary: "It holds.", findings: [] } },
    });
    const stop = new AbortController();
    const stopped = run.build(run.request(), stop.signal);
    while (!run.kinds().includes("goal-review")) await new Promise((next) => setTimeout(next, 10));
    stop.abort();
    await rejects(stopped);
    run.commit(path, text);
    const request = run.request();
    const { end, text: said } = await run.build(request);
    equal(end, "ready", said);
    deepEqual(run.kinds(), kinds);
    equal(placed(request), good);
    const other = execFileSync("git", ["status", "--porcelain"], { cwd: request.folder });
    equal(other.toString("utf8"), ` M ${file}\n`);
  }
});

test("a usage limit makes the task wait, and only the stopped job runs again", async () => {
  const run = await wave({
    "goal-dev": (call, attempt) => {
      if (attempt > 1) return changed({ [file]: good })(call);
      const failure = { kind: "quota_exhausted", message: "limit reached", resetsAt: null };
      return { failure: failure as never };
    },
  });
  const request = run.request();
  equal((await run.build(request)).end, "ready");
  deepEqual(run.waits, [60_000]);
  deepEqual(run.kinds(), ["goal-dev", "goal-dev", "goal-review"]);
});

test("a change of a file the task does not name goes back before the review", async () => {
  const run = await wave({
    "goal-dev": (call, attempt) => {
      if (attempt === 1) return changed({ [file]: good, "Core/Stray.cs": "class S { }\r\n" })(call);
      match(call.prompt, /names other files than these, so undo them: Core\/Stray\.cs/);
      execFileSync("git", ["rm", "-q", "-f", "Core/Stray.cs"], { cwd: call.workspace.folder });
      return changed({ [file]: good })(call);
    },
  });
  const request = run.request();
  equal((await run.build(request)).end, "ready");
  deepEqual(run.kinds(), ["goal-dev", "goal-dev", "goal-review"]);
  equal(existsSync(join(request.folder, "Core", "Stray.cs")), false);
});

test("a task that runs out of rounds is blocked with the reason, and a new try starts over", async () => {
  const run = await wave({ "goal-dev": changed({ [file]: "class XmlManager { int a; }\r\n" }) });
  const before = await run.build(run.request());
  equal(before.end, "blocked");
  equal(existsSync(run.proofs), false);
  match(before.text, /^given up at progress: .*still has 1 forbidden uses/);
  run.agents.reply = goalReply();
  const request = run.request();
  equal((await run.build(request)).end, "ready");
  equal(placed(request), good);
});

test("before it lands, a task runs only the tests that it or its developer names", async () => {
  const project = "tests/Unit.csproj";
  const asked = { project, name: "Unit.OtherTests.Saves" };
  const run = await wave(
    {
      "goal-dev": (call, attempt) => {
        const reply = changed({ [file]: `${good}// ${attempt}\r\n` })(call);
        const { answer } = reply as { answer: object };
        return { answer: { ...answer, askedTests: [asked] } };
      },
    },
    { goal: { test: (_request, n) => passedTests(2, ...(n === 1 ? [] : [asked.name])) } },
  );
  const { end, text } = await run.build(run.request());
  equal(end, "ready", text);
  // The first run lacks the asked test, so the developer has another round before the review.
  deepEqual(run.kinds(), ["goal-dev", "goal-dev", "goal-review"]);
  const both = "FullyQualifiedName=Unit.ModelTests.Loads|FullyQualifiedName=Unit.OtherTests.Saves";
  deepEqual(run.host.tests.map((item) => [item.project, item.filter]), [
    [project, both],
    [project, both],
  ]);
  const [first, again, review] = run.agents.calls.map((call) => call.prompt);
  match(first!, /every test that you name in askedTests[^]*full run of all tests is triggered later/);
  match(again!, /did not run and pass[^]*Unit\.OtherTests\.Saves/);
  match(review!, /a full run comes later/);
});

test("a developer may ask for any number of tests, also for those with a window", async () => {
  const [project, windows] = ["tests/Unit.csproj", "tests/Windows.csproj"];
  const names = (count: number) =>
    Array.from({ length: count }, (_, index) => `Unit.OtherTests.Saves${index}`);
  let count = 12;
  const shown = { project: windows, name: "Windows.FormTests.Opens" };
  const run = await wave(
    {
      "goal-dev": (call) => {
        const { answer } = changed({ [file]: good })(call) as { answer: object };
        const asked = names(count).map((name) => ({ project, name }));
        return { answer: { ...answer, askedTests: [...asked, shown] } };
      },
    },
    { goal: { test: () => passedTests(900, shown.name, ...names(count)) } },
  );
  equal((await run.build(run.request())).end, "ready");
  const [quick, windowed] = run.host.tests;
  equal(quick!.filter!.split("|").length, 13);
  deepEqual(
    [windowed!.project, windowed!.desktop, windowed!.filter],
    [windows, true, `FullyQualifiedName=${shown.name}`],
  );
  equal(run.host.places.length, 1);
  // More names than a command line holds have the whole project run.
  count = 700;
  equal((await run.build({ ...run.request(), task: "T002" })).end, "ready");
  equal(run.host.tests[2]!.filter, undefined);
});
