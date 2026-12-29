import { deepEqual, equal, match } from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { sliceErrors, takePlan } from "../src/engine/slice-files.js";
import { validateProofAudit, type ProofAudit } from "../src/goal/approved-proof.js";
import { goalPrompt } from "../src/goal/goal-job-input.js";
import type { GoalPlan, TrialBreak } from "../src/goal/goal-schemas.js";
import { breakErrors } from "../src/goal/trials.js";
import { scratch } from "./diagnosis-fixtures.js";
import type { JobCall } from "./diagnosis-harness.js";
import { allProven, changed, fixtureGoal, goalPlan } from "./goal-fixtures.js";
import { after, first } from "./gsd-path-build.js";
import { workflow } from "./gsd-path-goal-run.js";
import { leaves } from "./gsd-path-intent-replies.js";
import { decidedFiles, planFiles } from "./gsd-path-project.js";
import { file, good, wave } from "./gsd-path-wave.js";

const project = "tests/Unit.csproj";
const says = ["The class does harm: its test fails.", "A new file breaks: the build fails."];
const breaks = (word: string): TrialBreak[] => [
  {
    trial: 1,
    edits: [{ file, old: "class Manager {", new: `class Manager { // ${word}` }],
    project,
    tests: ["Unit.ModelTests.Loads"],
    expected: "Loads: it is  harmed",
  },
  {
    trial: 2,
    edits: [
      { file, old: "class Manager {", new: "class Manager { // unbuildable" },
      { file: "Core/New.cs", old: "", new: "class New { }\n" },
    ],
    project: null,
    tests: [],
    expected: "build of",
  },
];
/** The code stays the same in every round. */
const gives = (call: JobCall, trials: TrialBreak[]) => {
  const { answer } = changed({ [file]: good })(call) as { answer: object };
  return { answer: { ...answer, trials } };
};

test("the harness breaks a copy for each trial, and sends back what goes unnoticed", async () => {
  const run = await wave(
    { "goal-dev": (call, attempt) => gives(call, breaks(attempt === 1 ? "nothing" : "harm")) },
    {
      plans: { T001: goalPlan({ trials: says } as Partial<GoalPlan>) },
      widening: {
        build: ({ source }) =>
          readFileSync(join(source, file), "utf8").includes("{ // unbuildable") ? 1 : 0,
      },
      goal: {
        test: ({ source }) =>
          readFileSync(join(source, file), "utf8").includes("{ // harm /*")
            ? undefined
            : { passed: true, tests: 3, names: ["Unit.ModelTests.Loads"] },
      },
    },
  );
  const request = run.request();
  const { end, text } = await run.build(request);
  equal(end, "ready", text);
  deepEqual(run.kinds(), ["goal-dev", "goal-dev", "goal-review"]);
  const [asked, again, review] = run.agents.calls.map((call) => call.prompt);
  match(asked!, /1\. The class does harm: its test fails\.\n {2}2\. A new file breaks/);
  match(
    again!,
    /Trial 1, "The class does harm[^\n]*tests\/Unit\.csproj still passes with its break/,
  );
  equal(again!.includes('Trial 2, "'), false);
  match(review!, /The trials of the task[^]*Loads: it is harmed[^]*build of/);
  // Nothing of a trial is left in what is handed over.
  equal(readFileSync(join(request.folder, file), "utf8").includes("unbuildable"), false);
});

test("a developer has to give each trial once, with a break that can be made and seen", () => {
  const plan = goalPlan({ trials: says } as Partial<GoalPlan>);
  const [one, two] = breaks("harm");
  deepEqual(breakErrors([one!, two!], plan, fixtureGoal), []);
  deepEqual(breakErrors([], goalPlan(), fixtureGoal), []);
  const outside = { ...two!, edits: [{ file: "ci/plan.mjs", old: "", new: "" }], expected: "no" };
  const errors = breakErrors([one!, one!, outside], plan, fixtureGoal).join("\n");
  match(errors, /trial 1 is there 2 times, not once/);
  match(errors, /trial 2: 'ci\/plan\.mjs' is outside[^]*trial 2: expected says too little/);
  const windows = { ...one!, project: "tests/Windows.csproj", tests: [] };
  match(breakErrors([windows, two!], plan, fixtureGoal).join(), /opens windows, so no trial/);
});

test("a plan may not ask a developer for a run or a note, and says what is to be broken", () => {
  const folder = scratch("trials-plan-");
  for (const [path, text] of Object.entries(decidedFiles)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
  const own = { ...first.own, trials: ['"A use is planted: the build fails"'] };
  const files = planFiles([
    { ...first, own },
    { ...after, id: "T002" },
  ]);
  const errors = (given: Record<string, string>) => {
    deepEqual(takePlan(folder, given), []);
    return sliceErrors(folder, fixtureGoal, ["build-alpha"], 1);
  };
  deepEqual(errors(files), []);
  const path = Object.keys(files).find((name) => name.includes("T002"))!;
  const asking = files[path]!.replace(
    /^1\. .*$/m,
    "1. The Log says which tests failed.\n2. A Log class exists in Log.cs.",
  );
  const [only, ...others] = errors({ ...files, [path]: asking });
  match(only!, /^T002: it asks for a run or a note[^]*"The Log says which tests failed\."/);
  deepEqual(others, []);
});

test("the auditor sees the trials, and only then may a criterion rest on them", async () => {
  const { criteria, ...rest } = allProven("success criteria SC1 to SC1") as ProofAudit;
  const audit = { ...rest, criteria: [{ ...criteria[0]!, by: "trials" as const, tests: [] }] };
  const approved = { intent: "", decisions: "", criteria: 1, proof: null };
  deepEqual(validateProofAudit(audit, fixtureGoal, approved), ["SC1: there was no trial"]);
  deepEqual(validateProofAudit(audit, fixtureGoal, approved, 1), []);
  const run = await wave();
  const assessment = run.shared.goal.assessment!;
  const tried = [{ says: says[0]!, files: [file], by: project, shown: "Loads: it is harmed" }];
  const asked = { kind: "goal-audit", goal: fixtureGoal, longFiles: [], approved, tried } as const;
  const text = goalPrompt({ ...asked, assessment }, {}, { source: "source", context: "context" });
  match(text, /measure, comparison, trials, or tests[^]*The trials\.[^]*Loads: it is harmed/);
});

test("a trial goes from the plan to the end of the goal, where it proves a criterion", async () => {
  const own = { ...first.own, trials: [`"${says[0]}"`] };
  let audited = "";
  const run = workflow({
    "goal-plan": (call) => {
      const { answer } = leaves(call, planFiles([{ ...first, own }])) as { answer: object };
      return { answer: { ...answer, outcome: "planned" } };
    },
    "goal-dev": (call) => gives(call, breaks("harm").slice(0, 1)),
    "goal-audit": ({ prompt }) => {
      audited = prompt;
      const { criteria, ...rest } = allProven(prompt) as ProofAudit;
      return {
        answer: {
          ...rest,
          criteria: criteria.map((item) => ({ ...item, by: "trials", tests: [] })),
        },
      };
    },
  });
  await run.thread();
  run.say(true, "Go on.");
  const goal = await run.thread();
  equal(goal.status, "met", run.lines.join("\n"));
  match(audited, /The trials\.[^]*The class does harm: its test fails\.[^]*Loads: it is harmed/);
});
