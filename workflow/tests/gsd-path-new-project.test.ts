import { deepEqual, equal, match, rejects } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { openProject, openSlice } from "../src/engine/engine-project.js";
import { openGsdPath } from "../src/engine/gsd-path.js";
import { PhaseDriver } from "../src/engine/phase-driver.js";
import { processBranchGit } from "../src/git/branch-git.js";
import { Worktrees } from "../src/git/worktrees.js";
import { researchHandoff } from "../src/engine/research-handoff.js";
import { scratch } from "./diagnosis-fixtures.js";
import { evidence, found, open } from "./gsd-path-intent-replies.js";
import { decidedFiles, planFiles } from "./gsd-path-project.js";

const signal = new AbortController().signal;

/** A repository with an origin, and the opening of the project of a goal in it. */
async function repository() {
  const root = scratch("engine-project-");
  const folder = join(root, "repository");
  const origin = join(root, "origin.git");
  mkdirSync(folder);
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", folder, ...args], { encoding: "utf8" }).trim();
  execFileSync("git", ["init", "-q", "--bare", "-b", "trunk", origin]);
  git("init", "-q", "-b", "trunk");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.invalid");
  const commit = (path: string) => {
    mkdirSync(join(folder, path, ".."), { recursive: true });
    writeFileSync(join(folder, path), `${path}\n`);
    git("add", "-A");
    git("commit", "-q", "-m", path);
  };
  commit("README.md");
  git("remote", "add", "origin", origin);
  git("push", "-q", "origin", "trunk");
  const project = join(root, "plain-model");
  const slice = join(root, "slice-1");
  const inner = processBranchGit(folder);
  const engine = await openGsdPath({
    home: join(root, "home"),
    worktrees: join(root, "worktrees"),
    proofs: join(root, "proofs"),
  });
  const dependencies = { engine, git: inner, worktrees: new Worktrees(inner, folder) };
  return {
    git,
    commit,
    project,
    engine,
    open: () => openProject(dependencies, project, signal),
    state: () => new PhaseDriver(engine, project).state(signal),
    slice,
    openSlice: (commit: string) =>
      openSlice(dependencies, slice, { commit, goal: project }, signal),
    sliceState: () => new PhaseDriver(engine, slice).state(signal),
  };
}

test("a goal gets a folder of its own from what origin has, once", async () => {
  const run = await repository();
  // The person's own commit is not published, so the goal doesn't start from it.
  run.commit("Later.cs");
  equal(await run.open(), run.project);
  const { phase, status, branch, project } = await run.state();
  deepEqual(
    { phase, status, branch, project },
    {
      phase: "inspect",
      status: "active",
      branch: "gsd-path/M001",
      project: "plain-model",
    },
  );
  const recorded = readFileSync(join(run.project, ".project", "STATE.md"), "utf8");
  match(recorded, /^default_branch: trunk\b/m);
  equal(run.git("rev-parse", "gsd-path/M001"), run.git("rev-parse", "origin/trunk"));
  await new PhaseDriver(run.engine, run.project).move("a note", "inspect", "blocked", signal);
  await run.open();
  equal((await run.state()).status, "blocked");
});

test("a branch that is taken here or at origin is not used", async () => {
  const run = await repository();
  run.git("branch", "gsd-path/M001");
  run.git("push", "-q", "origin", "trunk:refs/heads/gsd-path/M002");
  await run.open();
  equal((await run.state()).branch, "gsd-path/M003");
});

test("an interrupted start is made again, but no work is thrown away", async () => {
  const run = await repository();
  await run.open();
  const state = join(run.project, ".project", "STATE.md");
  writeFileSync(state, readFileSync(state, "utf8").replace(/^branch: .*$/m, "branch: null"));
  await run.open();
  equal((await run.state()).branch, "gsd-path/M001");
  match(run.git("worktree", "list"), /plain-model .*\[gsd-path\/M001\]/);
  writeFileSync(join(run.project, "Work.cs"), "class Work { }\n");
  execFileSync("git", ["-C", run.project, "add", "Work.cs"]);
  execFileSync("git", ["-C", run.project, "commit", "-q", "-m", "work"]);
  rmSync(join(run.project, ".project"), { recursive: true });
  await rejects(run.open(), /its branch gsd-path\/M001 has work/);
});

test("a repository that publishes the engine's records is refused", async () => {
  const run = await repository();
  run.commit(".project/STATE.md");
  run.git("push", "-q", "origin", "trunk");
  await rejects(run.open(), /trunk holds \.project already/);
});

const lay = (project: string, files: Readonly<Record<string, string>>) => {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(project, path)), { recursive: true });
    writeFileSync(join(project, path), text);
  }
};

test("a slice starts from the accepted source with the goal's decisions, ready to be planned", async () => {
  const run = await repository();
  await run.open();
  // The decisions took the question that research answered out of the intent.
  const handoff = { ".project/research/RESEARCH.md": researchHandoff([open], [["stack"]]) };
  const answered = found("stack", [open]).replace("Repo root: /copy", `Repo root: ${run.project}`);
  lay(run.project, { ...decidedFiles, ...handoff, [evidence("stack")]: answered });
  // What was accepted so far is not published yet.
  run.commit("Accepted.cs");
  const accepted = run.git("rev-parse", "HEAD");
  equal(await run.openSlice(accepted), run.slice);
  const { phase, status, branch, milestone } = await run.sliceState();
  deepEqual([phase, status, branch, milestone], ["decide", "done", "gsd-path/M002", "m1"]);
  equal(run.git("rev-parse", "gsd-path/M002"), accepted);
  const intent = ".project/intent/INTENT.md";
  equal(readFileSync(join(run.slice, intent), "utf8"), decidedFiles[intent]);
  // One that goes on keeps what it has.
  const driver = new PhaseDriver(run.engine, run.slice);
  await driver.move("planning started", "plan", "active", signal);
  lay(run.slice, planFiles([{ id: "T001" }]));
  await driver.approvePlan(accepted, signal);
  await run.openSlice(accepted);
  const planned = await run.sliceState();
  deepEqual([planned.phase, planned.status], ["plan", "done"]);
  equal((await run.state()).phase, "decide");
});

test("a slice whose start was interrupted goes on, and none starts before the decisions", async () => {
  const run = await repository();
  await run.open();
  const accepted = run.git("rev-parse", "HEAD");
  await rejects(run.openSlice(accepted), /has no decisions yet/);
  equal((await run.sliceState()).phase, "inspect");
  lay(run.project, decidedFiles);
  await run.openSlice(accepted);
  const { phase, status } = await run.sliceState();
  deepEqual([phase, status], ["decide", "done"]);
});
