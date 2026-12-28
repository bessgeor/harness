import { deepEqual, equal, match, rejects } from "node:assert/strict";
import { test } from "node:test";
import { codeTree, findProof } from "../src/engine/proofs.js";
import { addBlock, counting } from "./block-fixtures.js";
import { changed, goalPlan, passedTests } from "./goal-fixtures.js";
import { betaRunsManager, file, good, wave, type WaveScripts } from "./gsd-path-wave.js";

const second = "Core/Second.cs";

/** A wave of two tasks that were built side by side and taken in one after the other. */
async function landedWave(scripts: WaveScripts = {}) {
  const run = await wave(
    {
      "goal-dev": (call) =>
        call.prompt.includes(second)
          ? changed({ [second]: "class Second { }\r\n" })(call)
          : changed({ [file]: good })(call),
    },
    {
      ...scripts,
      plans: { T002: goalPlan({ files: [second], preparatory: true, cases: ["career-beta"] }) },
    },
  );
  const requests = [run.request("T001"), run.request("T002")];
  for (const request of requests) equal((await run.build(request)).end, "ready");
  // The engine's own records change with every task, and are no code.
  run.commit(".project/tasks/T001.md", "status: done");
  for (const request of requests) run.land(request);
  const head = codeTree(run.folder, "HEAD");
  return { ...run, proof: () => findProof(run.proofs, "whole", head), head };
}

test("all checks run once on what the tasks make together, and leave a proof for that code", async () => {
  const run = await landedWave();
  equal(run.proof(), null);
  equal(findProof(run.proofs, "task", run.head), null);
  const jobs = run.kinds().length;
  const { problem, state } = await run.check(["T001", "T002"]);
  equal(problem, null);
  equal(run.proof()?.of, "wave 1");
  equal(state.goal.next, "promote");
  equal(state.widenings["goal-1-wave-1"]?.status, "verified");
  equal(state.goal.step!.after!.uses, 0);
  // Quick tests, window tests, saved characters and every level of the comparison; no model job.
  deepEqual(run.host.tests.slice(-2).map((item) => item.desktop), [false, true]);
  deepEqual(run.host.tests.slice(-2).map((item) => item.filter), [undefined, undefined]);
  deepEqual(run.host.saves, ["goal goal-1-wave-1 saves"]);
  deepEqual(run.compared(), [["build-alpha", "career-beta"]]);
  equal(run.kinds().length, jobs);

  const builds = run.widened.builds.length;
  equal((await run.check(["T001", "T002"])).problem, null);
  equal(run.widened.builds.length, builds);
});

test("a wave whose tasks passed alone but fail together has no proof, and says why", async () => {
  const run = await landedWave({
    goal: {
      test: ({ label }) =>
        label === "goal goal-1-wave-1 tests"
          ? { passed: false, stage: "tests", failures: ["Both write it."] } as never
          : passedTests(),
    },
  });
  const { problem, executionFailure } = await run.check(["T001", "T002"]);
  equal(problem?.source, "tests");
  match(problem!.text, /Both write it\./);
  equal(executionFailure, false);
  equal(run.proof(), null);

  // Other code is checked anew.
  run.host.script = {};
  run.commit(second, "class Second { int repaired; }\r\n");
  equal((await run.check(["T001", "T002"])).problem, null);
  equal(run.proof(), null);
  equal(findProof(run.proofs, "whole", codeTree(run.folder, "HEAD"))?.of, "wave 1");
});

test("the project's own block judges each task, and what the tasks make together", async () => {
  const run = await landedWave({
    blocks: (project) => addBlock(project, "pair", "check-task", `
      const both = ${JSON.stringify([file, second])}
        .every((path) => asked.input.changedFiles.includes(path));
      say(both ? { outcome: "failed", findings: [{ says: "They don't fit together." }] } : {});`),
    named: { "check-task": ["step-checks", "pair"] },
  });
  const { problem, executionFailure } = await run.check(["T001", "T002"]);
  deepEqual(
    [problem?.source, problem?.text, executionFailure],
    ["block", "pair:\nThey don't fit together.", false],
  );
  equal(run.proof(), null);
});

test("a guard for every task judges each one, and one for a round only what they make together", async () => {
  const check = (word: string) =>
    ({ block: "words", measure: { word }, number: "words.found", better: "less" }) as const;
  const shared = { about: "The words.", why: "Code brings them." };
  const starts = { project: "tests/Unit.csproj", test: "Unit.Speed.Starts" };
  const run = await landedWave({
    blocks: (project) => addBlock(project, "words", "measure", counting(second)),
    goal: { test: () => passedTests(3, starts.test) },
    guards: {
      named: [
        { ...shared, name: "nothing", check: check("Third"), taken: "task" },
        { ...shared, name: "classes", check: check("class"), taken: "wave" },
        { ...shared, name: "speed", check: starts, taken: "task" },
      ],
      starts: { nothing: 0, classes: 0 },
    },
  });
  match(run.host.tests[0]!.filter!, /Unit\.Speed\.Starts/);
  const { problem } = await run.check(["T001", "T002"]);
  equal(problem?.source, "guard");
  match(problem!.text, /classes, The words\.: it was 0 at the goal's start, and it is 1 now/);
  equal(problem!.text.includes("nothing,"), false);
  equal(run.proof(), null);
});

test("a screen that the tasks change together refuses the wave", async () => {
  const run = await landedWave({
    widening: {
      observe: (_request, name, capture, baseline) =>
        !baseline && name === "career-beta" && capture === "skills"
          ? { passed: false, candidate: [1, 2, 3] }
          : undefined,
    },
  });
  const { problem } = await run.check(["T001", "T002"]);
  equal(problem?.source, "screens");
  match(problem!.text, /career-beta\/skills/);
  equal(run.proof(), null);
});

/** One task that changes the class which only the second case runs, and whose plan names no case. */
async function shownByBeta(scripts: WaveScripts = {}) {
  const run = await wave(
    { "goal-dev": changed({ [file]: good }) },
    { ...scripts, plans: { T001: goalPlan({ cases: [] }) } },
  );
  const request = run.request("T001");
  equal((await run.build(request)).end, "ready");
  run.land(request);
  const proof = () => findProof(run.proofs, "whole", codeTree(run.folder, "HEAD"));
  return { ...run, proof };
}

test("an early wave compares the cases that run its change, which proves nothing to accept", async () => {
  const run = await shownByBeta({ known: betaRunsManager });
  const { problem, state } = await run.check(["T001"], 1, false, false);
  equal(problem, null);
  deepEqual(run.compared(), [["career-beta"]]);
  equal(state.goal.step!.compared?.isPart, true);
  const { worktrees } = run.dependencies;
  deepEqual(worktrees.holding(state.goal.step!.tip!, ["Manager"], ["Core"]), [file]);
  deepEqual(worktrees.holding(state.goal.step!.tip!, ["Manage"], ["Core"]), []);
  equal(run.proof(), null);
  await rejects(
    run.dependencies.goal.run("promote", { ...run.shared, ...state }, run.dependencies.store),
    /was not compared in every case/,
  );

  // The same code as the end of the plan is compared in every case, these first.
  equal((await run.check(["T001"], 1, false, true)).problem, null);
  deepEqual(run.compared().slice(1), [["career-beta"], ["build-alpha"]]);
  equal(run.proof()?.of, "wave 1");
});

test("an early wave compares every case when nothing tells which ones its change shows in", async () => {
  const run = await shownByBeta();
  equal((await run.check(["T001"], 1, false, false)).problem, null);
  deepEqual(run.compared(), [["build-alpha", "career-beta"]]);
  equal(run.proof()?.of, "wave 1");
  match(run.lines.join("\n"), /all 2 cases are compared, as it is not known which methods/);
});

test("a reviewer without an answer is no verdict on the code, and is asked again", async () => {
  const run = await landedWave();
  const failure = { failure: { kind: "timeout", message: "no answer", resetsAt: null } as never };
  const { reply } = run.agents;
  run.agents.reply = () => failure;
  const refused = await run.check(["T001", "T002"], 1, true);
  equal(refused.executionFailure, true, refused.problem?.text);
  run.agents.reply = reply;
  equal((await run.check(["T001", "T002"], 1, true)).problem, null);
});

test("a check that could not run is no verdict on the code, and runs again", async () => {
  const run = await landedWave({ goal: { savesStatus: () => 2 } });
  const { problem, executionFailure } = await run.check(["T001", "T002"]);
  match(problem!.text, /characters could not be saved/);
  equal(executionFailure, true);
  run.host.script = {};
  equal((await run.check(["T001", "T002"])).problem, null);
});
