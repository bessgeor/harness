import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { documentName } from "../app-text.js";
import { threadBranches } from "../git/thread-source.js";
import { commitPatch } from "../repair/patch.js";
import type { ClusterWidening } from "../widening/cluster-widening.js";
import { machineOf } from "../remote-desktop/remote-request.js";
import { readResults } from "../widening/attribution.js";
import { stepBlocks } from "./goal-block-runs.js";
import { maximumBaselineTries } from "../widening/widening-service.js";
import { buildErrors, type StepPlace } from "./goal-host.js";
import { changedTests, countTests, guardStep, privateLines, testSources } from "./goal-guard.js";
import { brokenGoal } from "./guarded-goals.js";
import type { GoalInput, GoalUpdate } from "./goal-service.js";
import type { GoalFeedback, GoalState, GoalStep } from "./goal-state.js";
import { wholePlan } from "./goal-task.js";
import { runGoalTests } from "./goal-tests.js";
import { harmDone } from "./guard-runs.js";
import { guardTests } from "./guards.js";
import { measureCommit } from "./measure-commit.js";
import { assessReport, describeAssessment, noProgress } from "./model-assessment.js";
import {
  changedSaves,
  differingSaves,
  isLost,
  runSaves,
  type LostSaves,
  type SavesRun,
} from "./save-proof.js";
import { styleOf } from "./style-report.js";
import { isCompared } from "./goal-file.js";
import { GoalStepBase, type StepWork } from "./goal-step-base.js";
import { originalApp } from "../adapter.js";
import { runTrials } from "./trials.js";

/** Whether a path is one of `entries` or lies in a folder among them. */
const within = (path: string, entries: readonly string[]) =>
  entries.some((entry) => path === entry || path.startsWith(`${entry.replace(/\/$/, "")}/`));

/** The phases of a step that build, test and compare its change. */
export class GoalStepProof extends GoalStepBase {
  /**
   * Builds the step's source beside the accepted one and measures it: the patch rules, the build,
   * the progress and the tests.
   */
  async check(input: GoalInput): Promise<GoalState> {
    const work = this.work(input);
    const { step, goal } = work;
    const { worktrees, host, log, now, repositoryRoot } = this.dependencies;
    const source = join(step.folder, "source");
    const build = join(step.folder, "build");
    const signal = input.signal === undefined ? {} : { signal: input.signal };
    host.stopTests(source);
    worktrees.remove(source);
    rmSync(step.folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    // The change stays uncommitted on the accepted commit, which is what a promotion commits.
    worktrees.add(source, threadBranches.widening(input.threadId, step.id, 1), step.start);
    worktrees.restore(source, step.tip!);
    const patch = commitPatch(worktrees, step.start, step.tip, join(step.folder, "patch"));
    writeFileSync(join(step.folder, "change.diff"), patch.text);
    const text = (path: string, side: "before" | "after") => {
      const blob = worktrees.blob(side === "before" ? step.start : step.tip!, path);
      return blob === null ? null : worktrees.read(blob).toString("utf8");
    };
    const testsBefore = testSources(worktrees, step.start, goal.goal);
    const testsAfter = testSources(worktrees, step.tip!, goal.goal);
    const kept = (step.keptTests ?? []).map((test) => test.name);
    const change = {
      changedTests: changedTests(kept, testsBefore, testsAfter),
      change: { files: patch.files.length, added: patch.added, removed: patch.removed },
      style: styleOf(goal.goal, patch, text),
      after: null,
      breaks: [],
      unchecked: false,
    };
    const refused = guardStep(
      patch,
      goal.goal,
      step.sizeLimit,
      countTests(testsBefore),
      countTests(testsAfter),
    );
    const machine = privateLines(patch.text, [repositoryRoot, homedir(), tmpdir()]);
    if (machine.length > 0)
      refused.push(`the change names a folder of this machine: ${machine.slice(0, 5).join(" ")}`);
    const { onlyFiles } = step;
    if (onlyFiles !== undefined) {
      const others = patch.files
        .map((file) => file.path)
        .filter((path) => !within(path, onlyFiles));
      if (others.length > 0)
        refused.push(`the task names other files than these, so undo them: ${others.join(", ")}`);
    }
    if (refused.length > 0)
      return this.back(work, { source: "patch", text: refused.join("\n"), folders: [] }, change);
    const started = now().getTime();
    const buildLog = join(step.folder, "build.log");
    const status = await host.build({
      label: `goal ${step.id} build`,
      source,
      output: build,
      log: buildLog,
      signal: input.signal ?? new AbortController().signal,
    });
    if (status === 1)
      return this.back(
        work,
        {
          source: "build",
          text: buildErrors(existsSync(buildLog) ? readFileSync(buildLog, "utf8") : ""),
          folders: [],
        },
        change,
      );
    if (status !== 0)
      throw new Error(
        `goal ${step.id}: the build script exited with ${status} (see its output above).`,
      );
    log(`Goal step ${step.id}: built in ${((now().getTime() - started) / 1000).toFixed(0)} s.`);
    // Beside the step's folder, which the next check empties.
    const output = `${step.folder}-model.json`;
    const report = await measureCommit(this.dependencies, {
      label: `goal ${step.id} assessment`,
      app: join(build, "bin"),
      commit: step.tip!,
      goal: goal.goal,
      output,
      ...signal,
    });
    if (typeof report === "string")
      return this.back(work, { source: "progress", text: report, folders: [] }, change);
    const after = assessReport(goal.goal, step.tip!, report, output);
    log(`Goal step ${step.id}: ${describeAssessment(after)}.`);
    const measured = { ...change, after };
    const problem = noProgress(goal.assessment!, after, step.plan!.preparatory);
    if (problem !== null)
      return this.back(work, { source: "progress", text: problem, folders: [] }, measured);
    const broken = await this.brokenGoals(input, step);
    if (broken.length > 0) {
      const text = broken.map((item) => item.text).join("\n");
      const breaks = broken.map((item) => item.goal);
      return this.back(work, { source: "guard", text, folders: [] }, { ...measured, breaks });
    }
    let tested = await this.tests(input, step, false);
    // A developer may want to see a test with a window now, which others see where it lands.
    const windowed = goal.goal.acceptance.tests.filter((item) => item.desktop);
    const isAsked = step.askedTests?.some(({ project }) =>
      windowed.some((item) => item.project === project),
    );
    if (!("failed" in tested) && isAsked === true) {
      const { counts } = tested;
      const place = await host.place(step.tip!, input.options, input.signal);
      tested = await this.tests(input, step, true, place);
      if (!("failed" in tested)) tested = { ...tested, counts: { ...counts, ...tested.counts } };
    }
    if ("failed" in tested) return this.back(work, tested.failed, measured);
    const found = await stepBlocks(this.dependencies, input, step, "check-task");
    if (found !== null) return this.back(work, found, measured);
    const harm = await harmDone(this.dependencies, input, step, "task");
    if (harm !== null) return this.back(work, harm, measured);
    const shown = await runTrials(this.dependencies, input, step);
    if ("problem" in shown)
      return this.back(work, { source: "tests", text: shown.problem, folders: [] }, measured);
    // A wave has those of its tasks.
    const tried = step.plan!.trials?.length ? { tried: shown.tried } : {};
    const passed = { ...measured, ...tried, feedback: null, testCounts: tested.counts };
    return this.next(work, passed, "review");
  }

  /** The met goals that the step breaks, each with what breaks it. */
  private async brokenGoals(
    input: GoalInput,
    step: GoalStep,
  ): Promise<{ readonly goal: string; readonly text: string }[]> {
    const { host, guarded, brokenWays, allCases } = this.dependencies;
    const suite = allCases(input.options.caseFile);
    const broken = [...brokenWays(join(step.folder, "source"), suite)];
    for (const met of guarded()) {
      if (met.name === input.goal.goal.name) continue;
      const report = await measureCommit(this.dependencies, {
        label: `goal ${step.id} keeps ${met.name}`,
        app: join(step.folder, "build", "bin"),
        commit: step.tip!,
        goal: met,
        output: `${step.folder}-${met.name}.json`,
        ...(input.signal === undefined ? {} : { signal: input.signal }),
      });
      const text =
        typeof report === "string"
          ? `The goal ${met.name} was met, and now ${report}`
          : brokenGoal(met, report);
      if (text !== null) broken.push({ goal: met.name, text });
    }
    return broken;
  }

  /**
   * The goal's test projects that need the desktop, or those that do not, on the step's source; of
   * a task that is tested where it lands, only the tests that it, its developer or a guard for every
   * task names, and with the desktop only its developer's.
   */
  private tests(input: GoalInput, step: GoalStep, desktop: boolean, place: StepPlace = "here") {
    const { askedTests, keptTests = [] } = step;
    const planned = wholePlan(step.plan!).tests;
    const isPartial = askedTests !== undefined;
    const guarded = guardTests(input.goal.goal.guards, "task");
    const named = desktop ? [] : [...planned, ...guarded];
    return runGoalTests(this.dependencies, input, {
      label: `goal ${step.id} ${desktop ? "window tests" : "tests"}`,
      source: join(step.folder, "source"),
      folder: join(step.folder, "tests"),
      desktop,
      before: isPartial ? {} : (input.goal.testBaseline ?? {}),
      required: isPartial ? [...named, ...askedTests] : [...keptTests, ...planned],
      onlyRequired: isPartial,
      ...(place === "remote" ? { remoteCommit: step.tip! } : {}),
    });
  }

  /**
   * Runs the goal's own blocks for the whole, then what needs the desktop before the long
   * comparison: the tests with real windows and the saved files. The machine chosen here does all desktop work of the round.
   */
  async prove(input: GoalInput): Promise<GoalUpdate> {
    const given = this.work(input);
    const { goal } = given;
    const found = await stepBlocks(this.dependencies, input, given.step, "close-wave");
    if (found !== null) return { goal: this.back(given, found) };
    const harm = await harmDone(this.dependencies, input, given.step, "wave");
    if (harm !== null) return { goal: this.back(given, harm) };
    if (!isCompared(goal.goal)) return this.provedByTests(input, given);
    const { host, log } = this.dependencies;
    const place = await host.place(given.step.tip!, input.options, input.signal);
    const step: GoalStep = { ...given.step, place };
    const work = { ...given, step };
    log(`Goal step ${step.id}: proved ${place === "here" ? "on this machine" : "on GitHub"}.`);
    const tested = await this.tests(input, step, true, place);
    if ("failed" in tested) return { goal: this.back(work, tested.failed) };
    const testCounts = { ...step.testCounts, ...tested.counts };
    const compared = await this.saves(input, step);
    const { baseline } = compared;
    const withBaseline = { ...work, goal: { ...goal, savesBaseline: baseline } };
    if (compared.kind === "lost")
      return { goal: this.reject(withBaseline, "saves", compared.reason, {}, true) };
    if (compared.kind === "differ") return { goal: this.back(withBaseline, compared.feedback) };
    return {
      goal: this.next(withBaseline, { savesRun: compared.run, testCounts }, "widen"),
      widenings: { [step.id]: this.wideningOf(work, "widening") },
    };
  }

  /**
   * The end of the proof where no original is there to compare with. All tests ran in the check,
   * on this very change, and the goal's blocks for the whole have just passed.
   */
  private provedByTests(input: GoalInput, work: StepWork): GoalUpdate {
    const missing = input.goal.goal.acceptance.tests.filter(
      ({ project }) => work.step.testCounts?.[project] === undefined,
    );
    if (missing.length > 0)
      throw new Error(`No test of ${missing.map(({ project }) => project).join(", ")} was run.`);
    return {
      goal: this.next(work, {}, "promote"),
      widenings: { [work.step.id]: this.wideningOf(work, "verified") },
    };
  }

  /** The step as the change that is compared, and then committed on the accepted branch. */
  private wideningOf({ step, goal }: StepWork, status: "widening" | "verified"): ClusterWidening {
    const { cases = [], isPart = false } = step.compared ?? {};
    return {
      clusterId: step.id,
      attempt: 1,
      recordId: step.devRecord!,
      archive: step.folder,
      folder: step.folder,
      scope: {
        cases: [...new Set([...cases, ...step.plan!.cases])],
        captures: [],
        ...(isPart ? { isPart } : {}),
      },
      targets: [],
      status,
      build: { status: 0, durationMs: 0 },
      levels: [],
      rejection: null,
      commit: null,
      goal: {
        name: goal.goal.name,
        title: step.plan!.title,
        summary: step.summary!,
        commit: step.tip!,
      },
    };
  }

  private async saves(
    input: GoalInput,
    step: GoalStep,
  ): Promise<
    { readonly baseline: GoalState["savesBaseline"] } & (
      | { readonly kind: "same"; readonly run: string }
      | { readonly kind: "differ"; readonly feedback: GoalFeedback }
      | { readonly kind: "lost"; readonly reason: string }
    )
  > {
    let baseline = input.goal.savesBaseline;
    const run = await this.savesRun(
      input,
      `goal ${step.id} saves`,
      step.folder,
      join(step.folder, "build", "bin"),
      step.place === "remote" ? step.tip : null,
    );
    if (isLost(run)) {
      const text =
        `Saving and opening the test ${documentName}s failed with the changed ` +
        `app:\n${run.reasons.join("\n").slice(0, 8000)}`;
      const lost = {
        baseline,
        kind: "lost" as const,
        reason: `the ${documentName}s could not be saved: ${run.reasons.join("; ").slice(0, 2000)}`,
      };
      if (!run.candidateOnly) return lost;
      // An accepted build that fails too says that it is not this step's doing.
      const before = await this.savesBaseline(input, step, run.runFolder);
      if (isLost(before)) return lost;
      return {
        baseline: before,
        kind: "differ",
        feedback: { source: "saves", text, folders: [run.runFolder] },
      };
    }
    const comparison = {
      compare: this.dependencies.host.compareFiles,
      folder: `${step.folder}-saves`,
      ...(input.signal === undefined ? {} : { signal: input.signal }),
    };
    let differing = await differingSaves(run, comparison);
    if (differing.length > 0) {
      // What the accepted build saves otherwise than the released app too is not this step's doing.
      const before = await this.savesBaseline(input, step, run.runFolder);
      if (isLost(before))
        return {
          baseline,
          kind: "lost",
          reason: `the accepted build saved no baseline: ${before.reasons.join("; ").slice(0, 2000)}`,
        };
      baseline = before;
      const changed = await changedSaves(
        run,
        { runFolder: baseline.run, cases: run.cases },
        differing.map((item) => item.name),
        comparison,
      );
      differing = differing.filter((item) => changed.includes(item.name));
    }
    if (differing.length === 0) return { baseline, kind: "same", run: run.runFolder };
    const text = `The changed app saves ${documentName}s otherwise than before:\n${differing
      .map((item) => `${item.name}: ${item.text}`)
      .join("\n\n")
      .slice(0, 8000)}`;
    return {
      baseline,
      kind: "differ",
      feedback: { source: "saves", text, folders: [join(run.runFolder, "characters")] },
    };
  }

  /**
   * The run in which the accepted build saved the files, made when there is none yet. It is
   * one of the environment that made the step's own run, which it is compared with.
   */
  private async savesBaseline(
    input: GoalInput,
    step: GoalStep,
    ownRun: string,
  ): Promise<{ readonly commit: string; readonly run: string } | LostSaves> {
    const known = input.goal.savesBaseline;
    const machine = machineOf(ownRun);
    if (known?.commit === step.start && machineOf(known.run) === machine) return known;
    for (let attempt = 1; ; attempt++) {
      const before = await this.savesRun(
        input,
        `goal ${step.id} saves baseline`,
        `${step.folder}-baseline`,
        join(input.accepted.build!, "bin"),
        machine === null ? null : step.start,
      );
      if (isLost(before)) return before;
      const { runFolder } = before;
      if (machineOf(runFolder) === machine) return { commit: step.start, run: runFolder };
      if (attempt === maximumBaselineTries) {
        const reasons = ["no machine had the environment of the step's run"];
        return { runFolder, reasons, candidateOnly: false };
      }
    }
  }

  /**
   * A saves run, repeated once when it did not run to its end: something else may have disturbed
   * the desktop.
   */
  private async savesRun(
    input: GoalInput,
    label: string,
    folder: string,
    app: string,
    remoteCommit: string | null,
  ): Promise<SavesRun | LostSaves> {
    const request = {
      label,
      folder,
      suite: this.dependencies.allCases(input.options.caseFile),
      executable: join(app, originalApp().executable),
      options: input.options,
      ...(remoteCommit === null ? {} : { remoteCommit }),
      ...(input.signal === undefined ? {} : { signal: input.signal }),
    };
    const first = await runSaves(this.dependencies.host.capture, request);
    return isLost(first)
      ? runSaves(this.dependencies.host.capture, { ...request, label: `${label} again` })
      : first;
  }

  /**
   * The next level of the comparison with the released app; new differences go back to the
   * developer.
   */
  async widen(input: GoalInput): Promise<GoalUpdate> {
    const work = this.work(input);
    const { update, accepted } = await this.dependencies.widening.widen(
      this.wideningInput(input, work.step),
    );
    const changed = {
      widenings: { [work.step.id]: update },
      ...(accepted === null ? {} : { accepted }),
    };
    if (update.status === "verified")
      return { ...changed, goal: { ...work.goal, next: "promote" } };
    if (update.status !== "failed") return { ...changed, goal: work.goal };
    if (update.rejection?.executionFailure === true) {
      return { ...changed, goal: this.reject(work, "screens", update.rejection.reason, {}, true) };
    }
    return {
      ...changed,
      goal: this.back(
        work,
        this.screens(update.levels?.at(-1), update.rejection?.reason ?? "screens differ"),
      ),
    };
  }

  private screens(
    level: ClusterWidening["levels"][number] | undefined,
    reason: string,
  ): GoalFeedback {
    if (level?.run == null) return { source: "screens", text: reason, folders: [] };
    const { runFolder } = level.run;
    const rows = readResults(runFolder).results;
    const text = level.findings
      .filter(
        (finding) => finding.attribution === "introduced" || finding.attribution === "changed",
      )
      .slice(0, 20)
      .map((finding) => {
        const row = rows.find(
          (item) => item.case === finding.case && item.capture === finding.capture,
        );
        const images = [
          ["released", row?.canonicalCapture],
          ["changed", row?.candidateCapture],
        ]
          .filter(([, path]) => path !== undefined)
          .map(([side, path]) => `${side}: ${join(runFolder, path!)}`);
        return `${finding.case}/${finding.capture}: ${finding.detail} ${images.join(", ")}`;
      });
    return {
      source: "screens",
      folders: [join(runFolder, "captures")],
      text: [
        "Screens of the changed app differ from the released one, and did not before. Look " +
          "at the images:",
        ...text,
        reason.slice(0, 2000),
      ].join("\n"),
    };
  }
}
