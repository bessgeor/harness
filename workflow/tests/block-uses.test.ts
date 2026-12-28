import { deepEqual, equal, match, rejects, throws } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { readBlocks } from "../src/blocks/block-lists.js";
import { goalPrograms } from "../src/blocks/goal-blocks.js";
import { processBranchGit } from "../src/git/branch-git.js";
import { Worktrees } from "../src/git/worktrees.js";
import { SourceGoalSchema, type SourceGoal } from "../src/goal/goal-file.js";
import type { GoalHost } from "../src/goal/goal-host.js";
import { measureGoal } from "../src/goal/goal-measure.js";
import { auditPrompt, measured } from "../src/goal/goal-prompts.js";
import { brokenGoal } from "../src/goal/guarded-goals.js";
import { measureCommit } from "../src/goal/measure-commit.js";
import {
  assessReport, describeAssessment, noProgress, remaining, type UsesReport,
} from "../src/goal/model-assessment.js";
import { harnessRoot } from "../src/harness-root.js";
import { SetupError } from "../src/host/setup-error.js";
import { addBlock } from "./block-fixtures.js";
import { repository, scratch } from "./diagnosis-fixtures.js";
import { fixtureGoal } from "./goal-fixtures.js";

const goal: SourceGoal = SourceGoalSchema.parse({
  ...fixtureGoal,
  name: "no-words",
  title: "No file says it",
  measure: { tool: "words", use: "a line that says the word.", values: { word: "XML" } },
});

/** Counts the lines of `Core/XmlManager.cs` with the goal's word. */
const counting = `
  const { word } = asked.input.measure.values;
  const text = readFileSync(asked.folders.work + "/Core/XmlManager.cs", "utf8");
  const uses = text.split("\\n").filter((line) => line.includes(word))
    .map((line) => ({ in: "Core/XmlManager.cs", says: line.trim() }));
  say({
    outcome: uses.length === 0 ? "passed" : "failed",
    findings: uses.length === 0 ? [] : [{ says: uses.length + " left" }],
    output: { schemaVersion: 1, uses },
  });`;

const report = (...places: string[]): UsesReport =>
  ({ schemaVersion: 1, uses: places.map((place) => ({ in: place, says: "XML" })) });
const assess = (...places: string[]) => assessReport(goal, "c", report(...places), "model.json");

test("any block for `measure` can measure a goal, with the values of the goal's file", async () => {
  const project = repository();
  addBlock(project, "words", "measure", counting);
  writeFileSync(join(project, "Core", "XmlManager.cs"), "// XML\n// none\n// XML too\n");
  const output = join(scratch("block-uses-"), "goal", "model.json");
  const found = await measureGoal({ harness: harnessRoot, project, goal, app: "", source: project, output });
  if (typeof found === "string") throw new Error(found);
  const read = assessReport(goal, "c", found, output);
  deepEqual([read.uses, remaining(read), describeAssessment(read)], [2, 2, "2 uses left in 1 places"]);
  deepEqual(JSON.parse(readFileSync(output, "utf8")), found);
});

test("a measure that contradicts itself or gives no uses is a setup error, and one without a report a reason", async () => {
  const asked = (text: string) => {
    const project = scratch("block-uses-broken-");
    addBlock(project, "words", "measure", text);
    return measureGoal({ harness: harnessRoot, project, goal, app: "", source: project, output: join(project, "o.json") });
  };
  await rejects(asked("say({});"), /passed without a report/);
  await rejects(asked("say({ output: { uses: 3 } });"), /gave no report of uses/);
  await rejects(
    asked('say({ output: { schemaVersion: 1, uses: [{ in: "a", says: "b" }] } });'),
    /passed with 1 uses left/,
  );
  await rejects(
    asked('say({ outcome: "failed", findings: [{ says: "x" }], output: { schemaVersion: 1, uses: [] } });'),
    /failed with 0 uses left/,
  );
  equal(await asked('say({ outcome: "failed", findings: [{ says: "no such file" }] });'), "no such file");
});

test("a commit is measured on a checkout of its own that is gone afterwards", async () => {
  const project = repository();
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", project, ...args], { encoding: "utf8" }).trim();
  writeFileSync(join(project, "Core", "XmlManager.cs"), "// XML\n");
  git("add", "-A");
  git("commit", "-q", "-m", "one use");
  const commit = git("rev-parse", "HEAD");
  // What lies in the project's folder now is not what is measured.
  writeFileSync(join(project, "Core", "XmlManager.cs"), "// none\n");
  addBlock(project, "words", "measure", `${counting}\n  writeFileSync(asked.folders.work + "/left.txt", "");`);
  const worktrees = new Worktrees(processBranchGit(project), project);
  const seen: string[] = [];
  const host = {
    measure: (request) => {
      seen.push(request.source);
      return measureGoal({ ...request, harness: harnessRoot, project });
    },
  } as Partial<GoalHost> as GoalHost;
  const output = join(scratch("block-uses-commit-"), "model.json");
  const asked = { label: "", app: "", output, commit };
  const found = await measureCommit({ host, repositoryRoot: project, worktrees }, { ...asked, goal });
  deepEqual(found, { schemaVersion: 1, uses: [{ in: "Core/XmlManager.cs", says: "// XML" }] });
  equal(existsSync(seen[0]!), false);
  equal(existsSync(join(project, "left.txt")), false);
});

test("progress and a met goal are judged by the uses that are left", () => {
  equal(noProgress(assess("a", "b"), assess("a"), false), null);
  match(noProgress(assess("a"), assess("a", "b"), true)!, /counts 2 uses, more than the 1 before/);
  match(noProgress(assess("a"), assess("b"), false)!, /still counts 1 uses, as before/);
  equal(noProgress(assess("a"), assess("b"), true), null);
  equal(brokenGoal(goal, report()), null);
  match(brokenGoal(goal, report("src/a.py"))!, /no-words was met, and this change breaks it: No file says it\.\n {2}src\/a\.py: XML/);
});

test("the agents hear what a use is, and nothing of a library", () => {
  const paths = { context: "context", source: "source" } as Parameters<typeof measured>[2];
  const said = measured(goal, assess("a", "a", "b"), paths).join("\n");
  match(said, /3 uses left in 2 places\nA use is a line that says the word\.\n/);
  match(said, /The places with the most uses: a 2, b 1\./);
  const audit = auditPrompt({ ...goal, statements: goal.statements.map((item) => ({ ...item, says: "Gone." })) }, assess(), [], paths);
  match(audit, /Is what the measure counts still there in a form that it does not count\?/);
  equal(/XML|compiled code|files of the library/.test(audit), false);
});

test("a goal's measure is looked up before it starts, and no step may reach the project's own", () => {
  const project = scratch("block-uses-lists-");
  const read = () => readBlocks(harnessRoot, project);
  const refused = (given: SourceGoal, message: RegExp) =>
    throws(() => goalPrograms(given, read), (error) => error instanceof SetupError && message.test(error.message));
  refused(goal, /No block is named 'words'/);
  addBlock(project, "words", "finish", "say({});");
  refused(goal, /'words' is a block for finish, not for measure/);
  addBlock(project, "other", "measure", "say({});");
  const other = { ...goal, measure: { ...goal.measure, tool: "other" } } as SourceGoal;
  deepEqual(goalPrograms(other, read).finish, []);
  refused({ ...other, areas: ["workflow/"] }, /its steps may change them: workflow\//);
  equal(SourceGoalSchema.safeParse({ ...goal, measure: { tool: "model-closure", use: "x" } }).success, false);
});
