import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { InMemoryStore, MemorySaver } from "@langchain/langgraph";
import { resolveAgentSettings } from "../src/agents/agent-settings.js";
import { QuotaWaiter } from "../src/diagnosis/quota-waiter.js";
import { captureNames } from "../src/cases/case-plan.js";
import { readBlocks } from "../src/blocks/block-lists.js";
import type { GoalBlocks } from "../src/blocks/goal-blocks.js";
import type { GuardStarts } from "../src/goal/guard-runs.js";
import type { Guard } from "../src/goal/guards.js";
import type { KnownRuns } from "../src/coverage/covering-cases.js";
import { gitVariables } from "../src/engine/git-variables.js";
import type { TaskRequest } from "../src/engine/task-desk.js";
import { taskBuilder, type Wave } from "../src/engine/task-work.js";
import { waveChecker } from "../src/engine/wave-check.js";
import { processBranchGit } from "../src/git/branch-git.js";
import { Worktrees } from "../src/git/worktrees.js";
import { GoalService, type GoalDependencies } from "../src/goal/goal-service.js";
import type { GoalPlan } from "../src/goal/goal-schemas.js";
import type { GoalState } from "../src/goal/goal-state.js";
import { assessReport } from "../src/goal/model-assessment.js";
import { harnessRoot } from "../src/harness-root.js";
import { createScratchFolder } from "../src/host/scratch-folder.js";
import type { RunOptions } from "../src/options/run-options.js";
import {
  WideningService,
  type WideningDependencies,
} from "../src/widening/widening-service.js";
import { fixtureAgents } from "./agent-fixtures.js";
import { plannedCase, repository, scratch } from "./diagnosis-fixtures.js";
import { FakeAgents } from "./diagnosis-harness.js";
import {
  FakeGoalHost,
  fixtureGoal,
  goalOptions,
  goalPlan,
  goalReply,
  type GoalReplies,
  type GoalScript,
} from "./goal-fixtures.js";
import { FakeWideningHost, type WideningScript } from "./widening-fixtures.js";

export const good = "class Manager { /* netstandard */ }\r\n";
export const file = "Core/XmlManager.cs";

/** Runs in which only the second case runs a method of the changed class. */
export const betaRunsManager: readonly KnownRuns[] = [
  {
    list: {
      methods: ["Manager", "Other"].map((name, id) => {
        const type = `Chummer.${name}`;
        return { id, type, name: "Load", signature: "()", accessor: false };
      }),
    },
    ran: new Map([
      ["build-alpha", [1]],
      ["career-beta", [0, 1]],
    ]),
  },
];

export type WaveScripts = {
  readonly widening?: WideningScript;
  readonly goal?: GoalScript;
  /** The plan of each task; one that takes the XML out when absent. */
  readonly plans?: Readonly<Record<string, GoalPlan>>;
  /** Adds the project's own blocks. */
  readonly blocks?: (project: string) => void;
  /** Those that the goal names. */
  readonly named?: GoalBlocks;
  /** What is known of the methods the cases run; nothing when absent. */
  readonly known?: readonly KnownRuns[];
  /** What the goal protects, and what its guards counted at the start. */
  readonly guards?: { readonly named: readonly Guard[]; readonly starts: GuardStarts };
};

/** The rounds of a wave's tasks over a scratch repository, with scripted agents and host. */
export async function wave(replies: GoalReplies = {}, scripts: WaveScripts = {}) {
  const sources = repository();
  scripts.blocks?.(sources);
  const goalFile =
    {
      ...fixtureGoal,
      ...(scripts.named === undefined ? {} : { blocks: scripts.named }),
      ...(scripts.guards === undefined ? {} : { guards: [...scripts.guards.named] }),
    };
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", sources, ...args], { encoding: "utf8" }).trim();
  git("add", "-A");
  git("commit", "-q", "-m", "clean");
  const root = scratch("engine-tasks-");
  const agents = new FakeAgents(goalReply(replies));
  const lines: string[] = [];
  const log = (line: string) => void lines.push(line);
  const branchGit = processBranchGit(sources);
  const worktrees = new Worktrees(branchGit, sources);
  const cases = [plannedCase(root, "alpha"), plannedCase(root, "beta", "career")];
  const captures = (name: string) => captureNames(cases.find((item) => item.name === name)!);
  const widened = new FakeWideningHost(root, captures, scripts.widening);
  const host = new FakeGoalHost(widened, sources, scripts.goal);
  const waits: number[] = [];
  const quota = new QuotaWaiter("test", async (time) => void waits.push(time), log);
  const threadFolder = () => join(root, "thread");
  const now = () => new Date("2026-12-27T12:00:00Z");
  const widening = new WideningService({
    threadFolder,
    build: widened.build,
    capture: widened.capture,
    allCases: () => cases,
    git: branchGit,
    worktrees,
    fixes: { root: "", archive: () => { throw new Error("no fix"); } },
    now,
    log,
    inputs: { environment: async () => "environment-1", changed: async () => [] },
  } as Partial<WideningDependencies> as WideningDependencies);
  const goal = new GoalService({
    repositoryRoot: sources,
    threadFolder,
    widening,
    capturedApp: join(root, "app"),
    host,
    git: branchGit,
    worktrees,
    quota,
    agents: () => agents,
    reviewRules: () => [],
    guarded: () => [],
    brokenWays: () => [],
    withFoundGuards: (found) => found,
    approved: () => null,
    blocks: () => readBlocks(harnessRoot, sources),
    allCases: () => cases,
    createScratchFolder,
    now,
    log,
  } as Partial<GoalDependencies> as GoalDependencies);
  const start = git("rev-parse", "HEAD");
  const output = join(root, "model.json");
  const report = await host.measure({ label: "before", app: "", source: sources, goal: fixtureGoal, output });
  if (typeof report === "string") throw new Error(report);
  const assessment = assessReport(fixtureGoal, start, report, output);
  const shared = {
    threadId: "wf-1",
    step: "goal-1",
    options: {
      goal: goalOptions,
      agents: resolveAgentSettings(fixtureAgents),
      caseFile: "cases.json",
    } as Partial<RunOptions> as RunOptions,
    fingerprints: { environment: "environment-1" },
    accepted: {
      branch: "accepted/wf-1", base: start, sourceCommit: start, commit: null, source: sources,
      build: null, baselineRuns: [], promoted: [],
    },
    widenings: {},
    goal: {
      goal: goalFile, status: "working", reason: null, next: "assess", waiting: null,
      spentMs: 0, assessment, first: assessment, audit: null, auditRecords: [], step: null,
      steps: [], testBaseline: {}, savesBaseline: null,
      ...(scripts.guards === undefined ? {} : { guardStarts: scripts.guards.starts }),
    } satisfies GoalState,
    sizeLimit: 400,
    planOf: (task: string) => scripts.plans?.[task] ?? goalPlan(),
    proofs: join(root, "proofs"),
    folderOf: (task: string) => join(root, "tasks", task),
  } as unknown as Wave;
  const checkpointer = new MemorySaver();
  const store = new InMemoryStore();
  let folders = 0;
  /** A new worktree of the engine for the task, on the branch's newest commit. */
  const request = (task = "T001"): TaskRequest => {
    const folder = join(root, `isolate-${++folders}`);
    // With the engine's settings, which write every file as it was committed.
    execFileSync("git", ["-C", sources, "worktree", "add", "-q", "--detach", folder], {
      env: { ...process.env, ...gitVariables },
    });
    return { task, file: `${task}.md`, folder, base: git("rev-parse", "HEAD") };
  };
  const knownRuns = () => ({
    suite: cases.map((item) => item.name),
    known: scripts.known ?? [],
  });
  const dependencies = { knownRuns, goal, worktrees, checkpointer, store, now, log };
  /** Has the engine take a task's folder in, as one commit on the branch. */
  const land = ({ folder }: TaskRequest) => {
    execFileSync("git", ["add", "-A"], { cwd: folder });
    execFileSync("git", ["commit", "-q", "-m", "a task"], { cwd: folder });
    const landed = execFileSync("git", ["rev-parse", "HEAD"], { cwd: folder, encoding: "utf8" });
    git("cherry-pick", landed.trim());
  };
  const commit = (path: string, text: string) => {
    mkdirSync(join(sources, path, ".."), { recursive: true });
    writeFileSync(join(sources, path), text);
    git("add", "-A");
    git("commit", "-q", "-m", `changes ${path}`);
  };
  /** The cases that the check compares, run by run. */
  const compared = () =>
    widened.captures
      .filter((item) => item.request.label.startsWith("widen "))
      .map((item) => item.request.cases);
  return {
    compared,
    /** What a build of the whole plan is given, but for the engine's own. */
    dependencies, shared, root,
    agents, lines, waits, host, widened, request, land, commit, git,
    folder: sources,
    proofs: join(root, "proofs"),
    kinds: () => agents.calls.map((call) => call.kind),
    /** Builds with a new builder, as after a restart of the harness. */
    build: (given: TaskRequest, signal = new AbortController().signal) =>
      taskBuilder(dependencies, shared)(given, signal),
    /** Checks what the tasks make together, with a new checker. */
    check: (tasks: readonly string[], number = 1, isReviewed = false, isLast = true) =>
      waveChecker(dependencies, shared)(
        { wave: number, folder: sources, commit: git("rev-parse", "HEAD"), tasks, isReviewed, isLast },
        new AbortController().signal,
      ),
  };
}

