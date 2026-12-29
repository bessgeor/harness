import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { BaseCheckpointSaver, BaseStore } from "@langchain/langgraph-checkpoint";
import type { GoalStage } from "../evals/eval-record.js";
import type { BranchGit } from "../git/branch-git.js";
import { goalHistory } from "../goal/goal-history.js";
import type { GoalInput, GoalUpdate } from "../goal/goal-service.js";
import type { GoalState } from "../goal/goal-state.js";
import { guardsNow } from "../goal/guard-runs.js";
import { guardTests } from "../goal/guards.js";
import { acceptedCommit } from "../widening/widening-service.js";
import { runBuild, type BuildEnd, type BuildInput } from "./build-loop.js";
import { openProject, openSlice } from "./engine-project.js";
import {
  approvalGap,
  engineProject,
  personWish,
  refuseWish,
  type PersonWish,
} from "./goal-approval.js";
import { foundGuards, ownGoal, withFoundGuards } from "./found-guards.js";
import { findGuards, type GuardDependencies } from "./guard-loop.js";
import type { GsdPath, GsdPathFolders } from "./gsd-path.js";
import { defineGoal } from "./intent-loop.js";
import type { PhaseDependencies } from "./phase-graph.js";
import { planSlice } from "./plan-loop.js";
import type { EngineWorkDependencies } from "./task-work.js";

export type GoalEngineDependencies = Omit<PhaseDependencies, "engine" | "store"> &
  Pick<GuardDependencies, "blocks" | "guarded" | "host" | "worktrees"> &
  Pick<EngineWorkDependencies, "goal" | "knownRuns"> & {
    readonly checkpointer: BaseCheckpointSaver;
    readonly repositoryRoot: string;
    readonly git: BranchGit;
    /** A folder of the harness's records for each goal. */
    readonly goals: string;
    /** The home folder that GSD Path's scripts see. */
    readonly home: string;
    /**
     * Where GSD Path puts the tasks' worktrees, those of each project folder apart. It refuses a
     * folder inside the repository.
     */
    readonly taskWorktrees: string;
    readonly threadFolder: (threadId: string) => string;
    readonly caseNames: (caseFile: string) => readonly string[];
    readonly openEngine: (
      folders: GsdPathFolders,
    ) => Promise<Pick<GsdPath, "run" | "variables" | "skill">>;
  };

/** The most tasks that are built at once; their builds and tests wait at the machine's own gates. */
const tasksAtOnce = 2;

/** How often a build goes on whose checks were disturbed, such as by a person at the desktop. */
const mostDisturbances = 3;

/**
 * Takes a goal one step further with GSD Path: it defines the goal, once and across threads, waits
 * for the person's consent, plans the next slice from the accepted source, builds it wave by wave
 * and hands it over as one checked step that can be promoted. Every part goes on from its own
 * checkpoints when the step runs again.
 */
export function goalEngine(dependencies: GoalEngineDependencies) {
  const { repositoryRoot, goals, home, threadFolder, caseNames, openEngine } = dependencies;
  const { git, worktrees, taskWorktrees, log } = dependencies;

  return async (input: GoalInput, store: BaseStore): Promise<GoalUpdate> => {
    const { goal: given, threadId, options, fingerprints, accepted, widenings } = input;
    const signal = input.signal ?? new AbortController().signal;
    const step = given.step!;
    const assessment = given.assessment!;
    const { name } = given.goal;
    const own = ownGoal(given.goal);
    const report = readFileSync(assessment.report, "utf8");
    const records = join(goals, name);
    let spentMs = given.spentMs;
    let jobs: readonly string[] = [];

    const leave = (reason: string): GoalUpdate => {
      log(`Goal ${name}: ${reason}.`);
      return { goal: { ...given, step: null, spentMs, status: "unmet", reason } };
    };
    /** Leaves the goal for a later thread, once a person said what is missing. */
    const waitForPerson = (reason: string): GoalUpdate => {
      const { goal } = leave(reason);
      return { goal: { ...goal!, needsPerson: true } };
    };
    const giveUp = (stage: GoalStage, reason: string, executionFailure = false): GoalUpdate => {
      log(`Goal step ${step.id}: given up at ${stage}: ${reason}`);
      const rejection = { stage, reason, executionFailure };
      const ended = { ...step, records: jobs, spentMs: spentMs - given.spentMs, rejection };
      return { goal: { ...given, step: ended, spentMs, next: "roll_back" } };
    };

    const open = async (folder: string) => {
      const proofs = join(folder, "proofs");
      const engine = await openEngine({ home, worktrees: taskWorktrees, proofs });
      return { proofs, engine, dependencies: { ...dependencies, engine, store, git, worktrees } };
    };

    const whole = await open(records);
    const project = await openProject(whole.dependencies, engineProject(records), signal);
    const define = (wish: PersonWish | null) =>
      defineGoal(
        whole.dependencies,
        // The goal's own phases outlast the thread that started them.
        {
          threadId: `engine-${name}`,
          options,
          goal: own,
          assessment,
          report,
          project,
          records,
        },
        signal,
        wish,
      );
    const defined = await define(null);
    if (defined.questions.length > 0) return waitForPerson(defined.reason!);
    if (defined.reason !== null) return leave(defined.reason);
    const wish = personWish(records);
    if (wish !== null) {
      const changed = await define(wish);
      if (changed.questions.length > 0) return waitForPerson(changed.reason!);
      if (changed.reason !== null) refuseWish({ project, records }, changed.reason);
    }
    const guarding = { threadId: `engine-${name}`, options, goal: own, report, project, records };
    const guards = await findGuards(whole.dependencies, { ...guarding, thread: input }, signal);
    spentMs += guards.spentMs;
    if (guards.reason !== null) return leave(guards.reason);
    const askPerson = () => approvalGap({ repositoryRoot, project, records, name });
    const gap = askPerson();
    if (gap !== null) return waitForPerson(gap);
    const goal = withFoundGuards(own, foundGuards(records));
    const guarded = { ...input, goal: { ...given, goal } };
    const { starts, harm } = await guardsNow(dependencies, guarded, store, records);
    if (harm.length > 0) return leave(`a guard does not hold before any step: ${harm.join("\n")}`);
    const kept = [...(given.plannedTests ?? []), ...guardTests(goal.guards)];
    const plannedTests = [...new Map(kept.map((test) => [JSON.stringify(test), test])).values()];
    const protectedGoal: GoalState = { ...given, goal, guardStarts: starts, plannedTests };

    const folder = join(threadFolder(threadId), "goal", `${step.id}-engine`);
    const slice = await open(folder);
    const start = { commit: acceptedCommit(accepted), goal: project };
    const work = {
      threadId,
      step: step.id,
      options,
      records: folder,
      project: await openSlice(slice.dependencies, join(folder, "project"), start, signal),
      approvalGap: askPerson,
    };
    const planned = await planSlice(
      slice.dependencies,
      {
        ...work,
        report,
        brief: {
          goal,
          assessment,
          audit: given.audit,
          history: await goalHistory(store, name),
          sizeLimit: step.sizeLimit,
          cases: caseNames(options.caseFile),
          keptTests: plannedTests.map((test) => test.name),
        },
      },
      signal,
    );
    spentMs += planned.spentMs;
    jobs = planned.jobs;
    if (planned.needsApproval) return waitForPerson(planned.reason!);
    if (planned.reason !== null) return giveUp("plan", planned.reason);

    const build: BuildInput = {
      ...work,
      fingerprints,
      accepted,
      widenings,
      goal: { ...protectedGoal, step: null } satisfies GoalState,
      sizeLimit: step.sizeLimit,
      folderOf: (task) => join(folder, "work", task),
      proofs: slice.proofs,
      capacity: tasksAtOnce,
    };
    let built: BuildEnd;
    for (let disturbances = 1; ; disturbances++) {
      built = await runBuild(slice.dependencies, build, signal);
      if (!built.executionFailure || disturbances >= mostDisturbances) break;
      log(`Goal step ${step.id}: the build goes on after a disturbed check: ${built.reason}.`);
    }
    spentMs += built.spentMs;
    if (built.needsApproval) return waitForPerson(built.reason!);
    if (built.built === null) return giveUp("build", built.reason!, built.executionFailure);

    const { goal: done, ...state } = built.built;
    const { spentMs: buildMs, records: buildJobs, ...checked } = done.step!;
    const ended = {
      ...checked,
      number: step.number,
      sizeLimit: Math.max(step.sizeLimit, checked.sizeLimit),
      records: [...new Set([...jobs, ...buildJobs])],
      spentMs: planned.spentMs + buildMs,
    };
    return {
      ...state,
      goal: { ...protectedGoal, step: ended, spentMs, next: "promote" },
    };
  };
}
