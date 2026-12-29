import { deepEqual, doesNotMatch, equal, match, ok } from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { test } from "node:test";
import { harnessRoot } from "../src/harness-root.js";
import { projectVariable } from "../src/project-root.js";
import { scratch } from "./diagnosis-fixtures.js";
import { standInState } from "./stand-in-github.js";

const tests = join(harnessRoot, "workflow", "tests");

/** Makes a folder a repository of its own, with a bare origin. */
function withOrigin(folder: string, origin: string) {
  const git = (...args: string[]) => execFileSync("git", ["-C", folder, ...args], { stdio: "pipe" });
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.invalid");
  git("config", "core.autocrlf", "false");
  git("add", "-A");
  git("commit", "-q", "-m", "As it is");
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin]);
  git("remote", "add", "origin", origin);
  git("push", "-q", "origin", "main");
}

/**
 * A copy of the scratch project as a repository of its own, and how the workflow runs in it, with a
 * bare origin and what stands in for its GitHub. With `isEngine` its goal goes through GSD Path.
 */
function scratchProject(isEngine = false, harness = harnessRoot) {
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
  const origin = join(root, "tally.git");
  withOrigin(project, origin);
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
    SCRATCH_GITHUB: root,
    ...(isEngine ? { SCRATCH_ENGINE: "1" } : {}),
  };
  // Set in a test's own process, it would make the project's tests report to it.
  delete environment["NODE_TEST_CONTEXT"];
  mkdirSync(join(root, "local"));
  const start = (program: string, ...args: string[]) =>
    spawnSync(process.execPath, ["--import", "tsx", join(harness, "workflow", program), ...args], {
      cwd: harness,
      encoding: "utf8",
      env: environment,
      // A loop that waits for somebody would do so for hours; its output then says for whom.
      timeout: 6 * 60_000,
    });
  const setVariable = (name: string, value: string) => void (environment[name] = value);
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
  return { root, project, origin, git, run, person, asked, setVariable };
}

/**
 * The harness as it is here in a repository of its own, since a loop that repairs brings merges into
 * it. Without its `.gitignore`, git on Windows would add all of the linked node_modules.
 */
function harnessCopy() {
  const root = scratch("scratch-harness-");
  const folder = join(root, "harness");
  const listed = ["ls-files", "-z", "--cached", "--others", "--exclude-standard"];
  const files = execFileSync("git", ["-C", harnessRoot, ...listed], { encoding: "utf8" });
  for (const path of files.split("\0").filter((name) => /^(?:\.gitignore|package|workflow|contracts|openspec\/config)/.test(name)))
    if (existsSync(join(harnessRoot, path))) cpSync(join(harnessRoot, path), join(folder, path));
  symlinkSync(join(harnessRoot, "node_modules"), join(folder, "node_modules"), "junction");
  return folder;
}

/** The thread that ran last, and what became of its goal. */
function newestThread(project: string) {
  const threads = join(project, "out", "workflow", "threads");
  const thread = join(threads, readdirSync(threads).sort().at(-1)!);
  const outcome = readFileSync(join(thread, "outcome.json"), "utf8");
  return { thread, goal: (JSON.parse(outcome) as { readonly goal: Record<string, unknown> }).goal };
}

/** A commit that adds a file to a branch without touching the checkout. */
function committedOn(git: (...args: string[]) => string, branch: string, path: string, text: string) {
  const file = join(scratch("scratch-file-"), "file");
  writeFileSync(file, text);
  const blob = git("hash-object", "-w", file);
  const index = join(scratch("scratch-index-"), "index");
  const env = { ...process.env, GIT_INDEX_FILE: index };
  const top = git("rev-parse", "--show-toplevel");
  const indexed = (...args: string[]) =>
    execFileSync("git", ["-C", top, ...args], { encoding: "utf8", env }).trim();
  indexed("read-tree", branch);
  indexed("update-index", "--add", "--cacheinfo", `100644,${blob},${path}`);
  return git("commit-tree", indexed("write-tree"), "-p", branch, "-m", "Refuse every change");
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

test("a loop publishes the goal it met in the project's own repository", () => {
  const { project, origin, git, run } = scratchProject();
  const before = git("rev-parse", "HEAD");
  const loop = run("loop", "--goals", "--no-dashboard", "--pull-requests", "--max-runs", "3");
  equal(loop.status, 0, loop.stdout + loop.stderr);

  const { pulls, gates, calls } = standInState(origin);
  const thread = basename(newestThread(project).thread);
  deepEqual(
    pulls.map(({ branch, base, state }) => [branch, base, state]),
    [
      [`loop-fix/${thread}/goal-1`, "main", "MERGED"],
      [`loop-goal/quiet-library/${thread}`, "main", "MERGED"],
    ],
    loop.stdout,
  );
  // The project's own tests ran on both heads before either was merged.
  deepEqual(pulls.map(({ headCommit }) => gates[headCommit!]), ["success", "success"]);
  equal(calls.filter((call) => call === "pr merge").length, 2);
  for (const { title, body } of pulls)
    doesNotMatch(title + body, /Chummer|C#|released|compiled|captures|original app with|saves|undefined/i);

  const onOrigin = (...args: string[]) => git("-C", origin, ...args);
  equal(onOrigin("rev-parse", "main~2"), before);
  const files = onOrigin("diff", "--name-only", before, "main").split("\n");
  deepEqual(files, ["src/main.mjs", "src/tally.mjs", "test/tally.test.mjs", "workflow/goals/met/quiet-library.json"]);
  match(onOrigin("log", "-1", "--format=%B", pulls[0]!.headCommit!), /Change-Origin: evolution/);
  equal(git("status", "--porcelain"), "");
});

test("a change that the project's own checks refuse stays unmerged, and its goal unrecorded", () => {
  const { origin, git, run } = scratchProject();
  // Only on the default branch: what the loop has here passes.
  const refusing = 'import { test } from "node:test";\ntest("no", () => { throw new Error("no"); });\n';
  const commit = committedOn(git, "main", "test/refuses.test.mjs", refusing);
  git("push", "-q", "origin", `${commit}:refs/heads/main`);
  const loop = run("loop", "--goals", "--no-dashboard", "--pull-requests", "--max-runs", "1");
  match(loop.stdout, /goal-1: NOT merged, .*; CI's gate failed/);
  deepEqual(standInState(origin).pulls.map(({ state }) => state), ["OPEN"]);
  equal(git("-C", origin, "rev-parse", "main"), commit);
});

test("the project's own block is repaired in the project's repository, and a person merges it when it judges", () => {
  const harness = harnessCopy();
  const { root, project, origin, git, run, asked, setVariable } = scratchProject(false, harness);
  setVariable("SCRATCH_PERSON", "merges");
  withOrigin(harness, join(root, "harness.git"));
  mkdirSync(join(project, "src", "notes"));
  writeFileSync(join(project, "src", "notes", "words.txt"), "one two\n");
  git("add", "-A");
  git("commit", "-q", "-m", "Notes");
  git("push", "-q", "origin", "main");
  const options = ["--goals", "--no-dashboard", "--pull-requests", "--self-repair"];
  const loop = run("loop", ...options, "--max-runs", "3");
  equal(loop.status, 0, loop.stdout + loop.stderr);

  // The loop only opened it; a person merged it, and the loop went on with what they merged.
  match(loop.stdout, /pull\/1 waits for a review\. It changes a block that judges the work/);
  match(loop.stdout, /main held a newer block 'printing-lines', which runs now/);
  equal(newestThread(project).goal["status"], "met");
  const { pulls, calls } = standInState(origin);
  const [proposal, ...others] = pulls;
  match(proposal!.branch, /^loop-proposal\/self-/);
  match(proposal!.body, /PROPOSAL, not merged by the loop[^]*neutral: the same can pass/);
  deepEqual(pulls.map(({ state }) => state), ["MERGED", "MERGED", "MERGED"]);
  equal(calls.filter((call) => call === "pr merge").length, others.length);
  const { headCommit } = proposal!;
  const changedFiles = git("-C", origin, "diff", "--name-only", `${headCommit}^`, headCommit!);
  equal(changedFiles, "workflow/blocks/printing-lines.mjs");
  match(git("-C", origin, "log", "-1", "--format=%B", headCommit!), /Change-Origin: evolution/);
  // Nothing of it went to the harness's repository.
  deepEqual(standInState(join(root, "harness.git")).pulls, []);
  equal(git("-C", harness, "rev-list", "--count", "HEAD"), "1");
  equal(git("status", "--porcelain"), "");
  const own = asked().filter(({ kind }) => kind.startsWith("self-"));
  deepEqual(own.map(({ kind }) => kind), ["self-plan", "self-dev", "self-review"]);
  aboutThisProject(own);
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
