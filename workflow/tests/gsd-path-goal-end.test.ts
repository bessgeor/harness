import { deepEqual, equal, match } from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { personRequest } from "../src/engine/goal-approval.js";
import { allProven } from "./goal-fixtures.js";
import { validateProofAudit, type ProofAudit } from "../src/goal/approved-proof.js";
import { after, beside, second } from "./gsd-path-build.js";
import { leaves } from "./gsd-path-intent-replies.js";
import { planFiles } from "./gsd-path-project.js";
import { goalOfEngine, slice, workflow } from "./gsd-path-goal-run.js";

test("a goal whose measure is reached goes on until all that was approved is proven", async () => {
  const lacks = "No test shows that the order is kept.";
  const audits: string[] = [];
  const plans: string[] = [];
  const run = workflow({
    "goal-plan": (call) => {
      plans.push(call.prompt);
      const next = planFiles([{ ...beside, id: "T001" }]);
      const { answer } = leaves(call, plans.length === 1 ? slice : next) as { answer: object };
      return { answer: { ...answer, outcome: "planned" } };
    },
    "goal-audit": ({ prompt, workspace }) => {
      audits.push(prompt);
      const proven = allProven(prompt) as ProofAudit;
      const isApproved = readFileSync(join(workspace.folder, "INTENT.md"), "utf8");
      equal(isApproved, personRequest(run.records)!.intent);
      if (audits.length > 1) return { answer: proven };
      const criteria = proven.criteria.map((item) => ({ ...item, holds: false, shown: lacks }));
      return { answer: { verdict: "revise", summary: "Not yet.", findings: [lacks], criteria } };
    },
  });
  await run.thread();
  run.say(true, "Go on.");
  const goal = await run.thread();
  equal(goal.status, "met", run.lines.join("\n"));
  deepEqual(
    goal.steps.map(({ outcome, before, after: left }) => [outcome, before, left]),
    [
      ["promoted", 1, 0],
      ["promoted", 0, 0],
    ],
  );
  match(audits[0]!, /- SC1: Sentence 1 holds\.\n {2}Proven by: The measure counts nothing\./);
  equal(plans[0]!.includes("No use is left to lower"), false);
  match(
    plans[1]!,
    /No use is left to lower[^]*what the person approved is not all there[^]*No test shows that the order/,
  );
  equal(existsSync(join(run.sourceRepository, second)), true);
});

test("a criterion is not proven by a test that does not pass", async () => {
  const gone = [{ project: "tests/Unit.csproj", name: "Unit.ModelTests.Order" }];
  const run = workflow({
    "goal-plan": (call, attempt) => {
      const { answer } = leaves(call, slice) as { answer: object };
      return { answer: { ...answer, outcome: attempt === 1 ? "planned" : "stuck" } };
    },
    "goal-audit": ({ prompt }) => ({ answer: allProven(prompt, gone) }),
  });
  await run.thread();
  run.say(true, "Go on.");
  const goal = await run.thread();
  equal(goal.status, "unmet");
  match(goal.audit![0]!, /did not run and pass[^]*Unit\.ModelTests\.Order/);
});

test("an audit has to answer for every approved criterion", () => {
  const approved = { intent: "", decisions: "", criteria: 2, proof: null };
  const { criteria, ...rest } = allProven("success criteria SC1 to SC2") as ProofAudit;
  const [one, two] = criteria;
  const errors = (...given: ProofAudit["criteria"]) =>
    validateProofAudit({ ...rest, criteria: given }, goalOfEngine, approved);
  deepEqual(errors(one!, two!), []);
  deepEqual(errors(one!), ["criteria: SC2 is there 0 times, not once"]);
  deepEqual(errors(one!, { ...two!, tests: [] }), ["SC2: no test is named"]);
  deepEqual(errors(one!, { ...two!, by: "measure", tests: [] }), []);
  deepEqual(errors(one!, { ...two!, holds: false }), [
    "the verdict is approve, but SC2 does not hold",
  ]);
  match(errors(one!, two!, { ...two!, criterion: "SC3" })[0]!, /'SC3' is none of SC1, SC2/);
});
