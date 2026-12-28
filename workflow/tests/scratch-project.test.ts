import { deepEqual, doesNotMatch, equal, match, ok } from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { harnessRoot } from "../src/harness-root.js";
import { projectVariable } from "../src/project-root.js";
import { scratch } from "./diagnosis-fixtures.js";

const tests = join(harnessRoot, "workflow", "tests");

/**
 * A copy of the scratch project as a repository of its own, and how the workflow runs in it. With
 * `isEngine` its goal goes through GSD Path, which needs an origin.
 */
function scratchProject(isEngine = false) {
  const root = scratch("scratch-project-");
  const project = join(root, "project");
  cpSync(join(tests, "scratch-project"), project, { recursive: true });
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", project, ...args], { encoding: "utf8" }).trim();
  if (isEngine) {
    const goal = join(project, "workflow", "goals", "quiet-library.json");
    const file = JSON.parse(readFileSync(goal, "utf8")) as object;
    writeFileSync(goal, JSON.stringify({ ...file, engine: "gsd-path" }));
  }
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.invalid");
  git("config", "core.autocrlf", "false");
  git("add", "-A");
  git("commit", "-q", "-m", "The tool as it is");
  if (isEngine) {
    const origin = join(root, "origin.git");
    execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin]);
    git("remote", "add", "origin", origin);
    git("push", "-q", "origin", "main");
  }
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
    ...(isEngine ? { SCRATCH_ENGINE: "1" } : {}),
  };
  // Set in a test's own process, it would make the project's tests report to it.
  delete environment["NODE_TEST_CONTEXT"];
  mkdirSync(join(root, "local"));
  const start = (program: string, ...args: string[]) =>
    spawnSync(process.execPath, ["--import", "tsx", join(harnessRoot, "workflow", program), ...args], {
      cwd: harnessRoot,
      encoding: "utf8",
      env: environment,
    });
  const run = (...args: string[]) => start("tests/scratch-project-run.ts", ...args);
  /** What `npm run person` prints. */
  const person = (...args: string[]) => {
    const ran = start("src/engine/person-main.ts", ...args);
    equal(ran.status, 0, ran.stdout + ran.stderr);
    return ran.stdout;
  };
  const asked = () =>
    readFileSync(jobs, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { readonly kind: string; readonly prompt: string });
  return { root, project, git, run, person, asked };
}

/** The thread that ran last, and what became of its goal. */
function newestThread(project: string) {
  const threads = join(project, "out", "workflow", "threads");
  const thread = join(threads, readdirSync(threads).sort().at(-1)!);
  const outcome = readFileSync(join(thread, "outcome.json"), "utf8");
  return { thread, goal: (JSON.parse(outcome) as { readonly goal: Record<string, unknown> }).goal };
}

/** No agent hears of another project, of an original or of its screens. */
function aboutThisProject(asked: readonly { readonly kind: string; readonly prompt: string }[]) {
  for (const { kind, prompt } of asked)
    doesNotMatch(prompt, /Chummer|C#|released|original|Namespace|saved character|undefined/i, kind);
}

test("a project that is neither a Windows app nor has an original reaches a goal with its own block and commands", () => {
  const { project, git, run, asked } = scratchProject();
  const before = git("rev-parse", "HEAD");
  const ran = run("--goal", "quiet-library");
  equal(ran.status, 0, ran.stdout + ran.stderr);

  const { thread, goal } = newestThread(project);
  deepEqual(goal, {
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
  aboutThisProject(asked());
});

test("a thread of such a project asks for what it needs before it starts", () => {
  const { run } = scratchProject();
  const none = run();
  equal(none.status, 3);
  match(none.stdout, /declares no original app to compare with: .*name one with --goal/);
});

test("a loop works in such a project until its goal is met", () => {
  const { git, run, asked } = scratchProject();
  const loop = run("loop", "--goals", "--no-dashboard", "--max-runs", "3");
  equal(loop.status, 0, loop.stdout + loop.stderr);
  match(loop.stdout, /converged after 1 threads: exit 0/);
  match(git("show", "HEAD:src/main.mjs"), /console\.log\(tally/);
  equal(asked().filter(({ kind }) => kind === "goal-plan").length, 1);
});

test("GSD Path takes the same goal from its text to the merged change, with one look of a person", () => {
  const { root, project, git, run, person, asked } = scratchProject(true);
  const first = run("--goal", "quiet-library");
  equal(first.status, 0, first.stdout + first.stderr);
  equal(newestThread(project).goal["needsPerson"], true, first.stdout);
  match(person("list"), /quiet-library waits/);
  match(person("show", "quiet-library"), /The tool prints a line for each file/);
  match(first.stdout, /the guard prints noticed its trial/);

  const records = join(project, "out", "workflow", "engine-goals", "quiet-library");
  const request = readFileSync(join(records, "person-request.json"), "utf8");
  const { key } = JSON.parse(request) as { readonly key: string };
  const answer = join(root, "answer.json");
  writeFileSync(answer, JSON.stringify({ key, goOn: true, said: "Go on." }));
  person("answer", "quiet-library", "--from", answer);

  const second = run("--goal", "quiet-library");
  equal(second.status, 0, second.stdout + second.stderr);
  const { goal } = newestThread(project);
  deepEqual([goal["status"], goal["leftAfter"], goal["needsPerson"]], ["met", 0, undefined]);
  // Both waves are in the project, and nothing of the engine's.
  const files = git("diff", "--name-only", "HEAD^1", "HEAD").split("\n");
  deepEqual(files, [
    "src/main.mjs",
    "src/tally.mjs",
    "src/words.mjs",
    "test/tally.test.mjs",
    "test/words.test.mjs",
  ]);
  aboutThisProject(asked());
});
