import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { BranchGit } from "../git/branch-git.js";
import { canonicalPath, type Worktrees } from "../git/worktrees.js";
import { SetupError } from "../host/setup-error.js";
import { readRecords, writeRecord } from "./engine-records.js";
import type { GsdPath } from "./gsd-path.js";
import { PhaseDriver } from "./phase-driver.js";
import { engineRecords } from "./proofs.js";
import { askedIntent } from "./research-handoff.js";

export type ProjectDependencies = {
  readonly engine: Pick<GsdPath, "run" | "variables" | "skill">;
  /** The git of the repository that the goal is worked on in. */
  readonly git: BranchGit;
  readonly worktrees: Worktrees;
};

const intentFile = `${engineRecords}/intent/INTENT.md`;
const handoffFile = `${engineRecords}/research/RESEARCH.md`;
const stateFile = (project: string) => join(project, engineRecords, "STATE.md");

/** Whether GSD Path's records are there and tied to their branch, which ends their start. */
const hasStarted = (project: string) =>
  existsSync(stateFile(project)) &&
  !/^branch: null\b/m.test(readFileSync(stateFile(project), "utf8"));

/** The first branch of GSD Path's form that neither the repository nor its origin has. */
function freeBranch(git: BranchGit): string {
  const known = git(["for-each-ref", "--format=%(refname)", "refs/heads/gsd-path/"]);
  const published = git(["ls-remote", "origin", "refs/heads/gsd-path/*"]);
  const taken = new Set(`${known}\n${published}`.match(/gsd-path\/M\d+/g));
  for (let number = 1; ; number++) {
    const branch = `gsd-path/M${String(number).padStart(3, "0")}`;
    if (!taken.has(branch)) return branch;
  }
}

/** Takes a folder away whose start was interrupted, unless its branch has work. */
function clear({ git, worktrees }: ProjectDependencies, folder: string): void {
  if (!existsSync(folder)) return;
  const { branch } = worktrees.state(folder);
  const own = branch?.startsWith("gsd-path/") ? branch : null;
  if (own !== null && git(["rev-list", "-1", own, "--not", "--remotes=origin"]).trim() !== "")
    throw new SetupError(`${folder} lost its ${engineRecords}, but its branch ${own} has work.`);
  worktrees.remove(folder);
  if (own !== null) git(["branch", "--quiet", "-D", own]);
}

/** Makes the folder on a branch of its own from `start`, and starts GSD Path's records in it. */
async function begin(
  { engine, git }: ProjectDependencies,
  folder: string,
  start: string | null,
  signal: AbortSignal,
): Promise<void> {
  git(["fetch", "--quiet", "origin"]);
  git(["remote", "set-head", "origin", "--auto"]);
  const head = git(["symbolic-ref", "refs/remotes/origin/HEAD"]).trim();
  const defaultBranch = head.slice("refs/remotes/origin/".length);
  const from = start ?? head;
  if (git(["ls-tree", "--name-only", from, "--", engineRecords]).trim() !== "")
    throw new SetupError(
      `${start ?? defaultBranch} holds ${engineRecords} already, so ${basename(folder)} cannot ` +
        "start in it.",
    );
  const branch = freeBranch(git);
  // GSD Path starts a branch only at the newest commit of the default branch.
  git(["worktree", "add", "--quiet", "-b", branch, folder, head]);
  await new PhaseDriver(engine, folder).begin(branch, defaultBranch, signal);
}

/**
 * The folder that GSD Path works on a goal in: a worktree of the repository at `folder`, which is
 * made from the default branch of origin when it is not there. One that has started is left as it
 * is, since it holds the goal's records; one whose start was interrupted holds nothing yet and is
 * made again.
 */
export async function openProject(
  dependencies: ProjectDependencies,
  folder: string,
  signal: AbortSignal,
): Promise<string> {
  if (hasStarted(folder)) return folder;
  clear(dependencies, folder);
  await begin(dependencies, folder, null, signal);
  return folder;
}

/**
 * Takes away what the tasks of a build left that was given up: their checkouts under `root`, their
 * branches and the engine's marks for them. The engine names a task only by its number, so the
 * next build could not start its own. What the tasks had done stays on the harness's branches.
 */
export function clearTasks(
  { git, worktrees }: Pick<ProjectDependencies, "git" | "worktrees">,
  root: string,
): void {
  const isOurs = (folder: string) =>
    canonicalPath(folder).startsWith(`${canonicalPath(root)}/`);
  for (const { branch } of worktrees.list())
    if (branch?.startsWith("gsd-path-task/")) worktrees.removeLeft(branch, isOurs);
  const left = ["refs/heads/gsd-path-task/", "refs/gsd-path/task-authorizations/"];
  for (const ref of git(["for-each-ref", "--format=%(refname)", ...left]).split(/\r?\n/))
    if (ref !== "") git(["update-ref", "-d", ref]);
}

export type SliceStart = {
  /** The commit whose code the slice's tasks change: the source accepted so far. */
  readonly commit: string;
  /** The goal's own folder, with the intent and the decisions that a person agreed to. */
  readonly goal: string;
};

/** The way through GSD Path's phases to the decisions, for records that passed them before. */
const passed = [
  ["inspection artifacts passed", "inspect", "done"],
  ["define started", "define", "active"],
  ["milestone intent approved", "define", "done"],
  ["research started", "research", "active"],
  ["research evidence passed", "research", "done"],
  ["decide started", "decide", "active"],
  ["decisions passed their check", "decide", "done"],
] as const;

/**
 * The folder that GSD Path plans and builds one slice of a goal in: a worktree at `folder` from the
 * accepted source, which is ready to be planned. Its intent, research and decisions are those of
 * the goal's own folder, which no job does again; GSD Path checks them once more on the way. One
 * that has started goes on where it stands.
 */
export async function openSlice(
  dependencies: ProjectDependencies,
  folder: string,
  { commit, goal }: SliceStart,
  signal: AbortSignal,
): Promise<string> {
  const { engine, git } = dependencies;
  if (!hasStarted(folder)) {
    clear(dependencies, folder);
    await begin(dependencies, folder, commit, signal);
  }
  const driver = new PhaseDriver(engine, folder);
  const { phase, status } = await driver.state(signal);
  const at = passed.findIndex(([, name, state]) => name === phase && state === status);
  const isNew = phase === "inspect" && status === "active";
  // It is ready to be planned, or further.
  if (at === passed.length - 1 || (at < 0 && !isNew)) return folder;
  // An interruption may have left it at the commit that GSD Path starts every branch from.
  if (isNew) git(["reset", "--quiet", "--hard", commit], { worktree: folder });
  const decided = await new PhaseDriver(engine, goal).state(signal);
  if (decided.phase !== "decide" || decided.status !== "done" || decided.milestone === null)
    throw new SetupError(`The goal in ${goal} has no decisions yet, so no slice of it can start.`);
  const records = readRecords(goal);
  const intent = records[intentFile]!;
  for (const [path, text] of Object.entries(records))
    if (/^\.project\/(?:intent|research)\//.test(path))
      writeRecord(
        folder,
        path,
        text.replace(/^Repo root: .*$/m, () => `Repo root: ${folder}`),
      );
  // Deciding took answered questions out of the intent, and the check of the research wants them.
  writeRecord(folder, intentFile, askedIntent(intent, records[handoffFile]!));
  for (const [event, next, state] of passed.slice(at + 1)) {
    if (next === "decide" && state === "done") writeRecord(folder, intentFile, intent);
    const names = event === "milestone intent approved" ? { milestone: decided.milestone } : {};
    await driver.move(event, next, state, signal, names);
  }
  return folder;
}
