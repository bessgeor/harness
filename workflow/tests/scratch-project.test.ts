import { deepEqual, doesNotMatch, equal, match, ok } from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { harnessRoot } from "../src/harness-root.js";
import { projectVariable } from "../src/project-root.js";
import { scratch } from "./diagnosis-fixtures.js";

const tests = join(harnessRoot, "workflow", "tests");

/** A copy of the scratch project as a repository of its own, and how the workflow runs in it. */
function scratchProject() {
  const root = scratch("scratch-project-");
  const project = join(root, "project");
  cpSync(join(tests, "scratch-project"), project, { recursive: true });
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", project, ...args], { encoding: "utf8" }).trim();
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.invalid");
  git("config", "core.autocrlf", "false");
  git("add", "-A");
  git("commit", "-q", "-m", "The tool as it is");
  const profile = join(root, "profile.json");
  const claude = { provider: "claude" };
  writeFileSync(
    profile,
    JSON.stringify({ agents: { claudeBackend: "cli", jobs: { "goal-challenge": claude } } }),
  );
  const jobs = join(root, "jobs.jsonl");
  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    [projectVariable]: project,
    LOCALAPPDATA: join(root, "local"),
    PARITY_WORKFLOW_PROFILE: profile,
    SCRATCH_JOBS: jobs,
  };
  // Set in a test's own process, it would make the project's tests report to it.
  delete environment["NODE_TEST_CONTEXT"];
  mkdirSync(join(root, "local"));
  const run = (...args: string[]) =>
    spawnSync(process.execPath, ["--import", "tsx", join(tests, "scratch-project-run.ts"), ...args], {
      cwd: harnessRoot,
      encoding: "utf8",
      env: environment,
    });
  const asked = () =>
    readFileSync(jobs, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { readonly kind: string; readonly prompt: string });
  return { project, git, run, asked };
}

test("a project that is neither a Windows app nor has an original reaches a goal with its own block and commands", () => {
  const { project, git, run, asked } = scratchProject();
  const before = git("rev-parse", "HEAD");
  const ran = run("--goal", "quiet-library");
  equal(ran.status, 0, ran.stdout + ran.stderr);

  const threads = join(project, "out", "workflow", "threads");
  const thread = join(threads, readdirSync(threads)[0]!);
  const outcome = JSON.parse(readFileSync(join(thread, "outcome.json"), "utf8")) as {
    readonly goal: object;
  };
  deepEqual(outcome.goal, {
    name: "quiet-library",
    status: "met",
    reason: "It holds.",
    leftBefore: 1,
    leftAfter: 0,
    promoted: ["goal-1"],
    unmerged: {},
    rejected: [],
  });

  // The project's own block measured it, and its own commands built and tested each step.
  ok(existsSync(join(thread, "goal", "model-0.json-runs", "printing-lines-1", "answer.json")));
  ok(existsSync(join(thread, "goal", "goal-1", "build", "bin", "main.mjs")));
  ok(existsSync(join(thread, "goal", "goal-1", "tests", "all-1.xml")));
  equal(git("rev-parse", "HEAD^1"), before);
  match(git("show", "HEAD:src/main.mjs"), /console\.log\(tally/);
  equal(git("status", "--porcelain"), "");
  equal(git("worktree", "list").split("\n").length, 1);

  const kinds = asked().map(({ kind }) => kind);
  const rounds = ["goal-dev", "goal-dev", "goal-review"];
  deepEqual(kinds, ["goal-plan", "goal-challenge", ...rounds, "goal-audit"]);
  // The first change broke the tool: the project's own test saw it, before any reviewer did.
  match(asked()[3]!.prompt, /Tests of all fail:\n.*the tool prints the words of each file/);
  // Nobody hears of another project, of an original or of screens.
  for (const { kind, prompt } of asked())
    doesNotMatch(prompt, /Chummer|C#|released|original|screen|Namespace|saved character/i, kind);
});

test("a thread of such a project asks for what it needs before it starts", () => {
  const { run } = scratchProject();
  const none = run();
  equal(none.status, 3);
  match(none.stdout, /declares no original app to compare with: .*name one with --goal/);
});
