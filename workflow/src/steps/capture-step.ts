import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PlannedCase } from "../cases/case-plan.js";
import type { HostRunner } from "../host/host-runner.js";
import type { ScratchFolder } from "../host/scratch-folder.js";
import { SetupError } from "../host/setup-error.js";
import type { RunOptions } from "../options/run-options.js";
import type { WorkflowPaths } from "../paths.js";
import { z } from "zod";
import { countedLibrary } from "../coverage/coverage-goal.js";
import { noRemotePlace } from "../remote-desktop/remote-request.js";
import type { RoundCaptureRequest, RoundDesktop } from "../remote-desktop/round-desktop.js";
import { adapter, originalApp } from "../adapter.js";
import { appOptions } from "./app-options.js";
import { listFiles, sha256File } from "./fingerprint.js";
import { captureInputs, changedInputs } from "./input-fingerprints.js";
import { captureKey, type StepKey } from "./step-keys.js";
import { readDocument } from "./read-document.js";
import { remoteBatch, SideBySide, type Hands, type SideBySideDependencies } from "./side-by-side.js";
import { finishedStatus, type StepContext, type StepOutcome } from "./step-outcome.js";
import type { Lookup, StepStore } from "./step-store.js";

/** The files a completed capture run must have; their hashes guard a reused record, with every screenshot and UI tree. */
export const captureOutputs = ["summary.json", "results.json", "coverage.json"] as const;

export type CaptureDependencies = {
  readonly paths: WorkflowPaths;
  readonly host: HostRunner;
  readonly store: StepStore;
  readonly log: (line: string) => void;
  readonly now: () => Date;
  readonly createScratchFolder: (prefix: string, parent?: string) => ScratchFolder;
  /** Checks the inputs again, so a thread never mixes candidates or tools; replaceable in tests. */
  readonly changedInputs: typeof changedInputs;
  /** Remote machines for captures that may or must be taken there; none in a workflow that keeps all desktop work here. */
  readonly round?: Pick<RoundDesktop, "capture" | "captureThere" | "environment">;
  /** Set when a covering round may have several batches on remote machines at once, with this machine beside them. */
  readonly sideBySide?: Omit<SideBySideDependencies, "log">;
};

/** The cases a capture run covered, from its coverage document. */
const RunCasesSchema = z.object({ cases: z.array(z.object({ case: z.string() })) });

/** What one capture runner call captures: the named cases, and only the named captures unless the filter is null. */
export type CaptureSelection = { readonly cases: readonly string[]; readonly captures: readonly string[] | null };

/**
 * The capture runner's arguments for a selection under a thread's options; every capture run uses them. A candidate
 * executable replaces the thread's candidate (`out/candidate/bin/`); with `uiTrees` the candidate side records its UI trees.
 */
export function captureArguments(
  paths: WorkflowPaths, options: RunOptions, selection: CaptureSelection, runFolderFile: string, candidateExecutable: string | null = null, uiTrees = false,
): string[] {
  const args = [join(paths.captureTools, "Parity.Capture.dll"), ...appOptions(),
    "--case", selection.cases.join(","), "--case-file", options.caseFile, "--repo-root", paths.repositoryRoot, "--run-folder-file", runFolderFile];
  if (candidateExecutable !== null) args.push("--candidate-exe", candidateExecutable);
  if (selection.captures !== null) args.push("--capture", selection.captures.join(","));
  if (options.threshold !== null) args.push("--threshold", String(options.threshold));
  if (options.settingsOverlay !== null) args.push("--settings-overlay", options.settingsOverlay);
  if (options.canonicalCache !== null) args.push("--canonical-cache", options.canonicalCache);
  if (uiTrees) args.push("--ui-tree");
  return args;
}

export type CaptureRunRequest = {
  readonly paths: WorkflowPaths;
  readonly host: HostRunner;
  /** Creates the folder of the run folder file, in the parent it is given. */
  readonly createScratchFolder: (prefix: string, parent?: string) => ScratchFolder;
  readonly options: RunOptions;
  readonly selection: CaptureSelection;
  /** Names the run in the host's progress lines and its errors, for example `capture alpha`. */
  readonly subject: string;
  /** The executable to capture as the candidate instead of the thread's. */
  readonly candidateExecutable?: string;
  /** Record the candidate side's UI trees; only the thread's own captures do, for the inventory. */
  readonly uiTrees?: boolean;
  readonly signal?: AbortSignal;
};

/**
 * Runs the capture runner on the desktop lane and returns its finished status and run folder. Status 3, a run
 * that reports no folder, or one without its summary, results and coverage is a setup error.
 */
export async function runCaptureRunner(request: CaptureRunRequest): Promise<{ readonly status: 0 | 1 | 2; readonly runFolder: string }> {
  // The capture may run on another lane's machine, which sees the repository at the same path.
  const scratch = request.createScratchFolder("workflow-capture-", request.paths.laneScratch);
  try {
    const runFolderFile = join(scratch.path, "run-folder.txt");
    const exit = await request.host.run({
      resource: "desktop", label: request.subject, command: "dotnet",
      args: captureArguments(request.paths, request.options, request.selection, runFolderFile, request.candidateExecutable ?? null, request.uiTrees ?? false), ...(request.signal === undefined ? {} : { signal: request.signal }),
    });
    const status = finishedStatus(exit);
    if (status === null) throw new SetupError(`${request.subject} exited with ${exit}, so its run did not finish.`);
    if (!existsSync(runFolderFile)) throw new SetupError(`${request.subject} exited with ${exit} but did not report its run folder.`);
    const runFolder = readFileSync(runFolderFile, "utf8").trim();
    for (const output of captureOutputs) {
      if (!existsSync(join(runFolder, output))) throw new SetupError(`${request.subject} exited with ${exit} but wrote no ${join(runFolder, output)}.`);
    }
    return { status, runFolder };
  } finally {
    scratch.remove();
  }
}

/** The files of a run folder's subfolder, relative to the run folder; none when it does not exist. */
function filesUnder(runFolder: string, folder: string): string[] {
  return existsSync(join(runFolder, folder)) ? listFiles(join(runFolder, folder), true).map((path) => `${folder}/${path}`) : [];
}

/** Captures one case on the desktop lane, or reuses a completed capture with the same inputs. */
export class CaptureStep {
  /** The captures that are running, and the environment reading they share until the last of them ends. */
  private running = 0;
  private reading: Promise<string> | null = null;
  /** The remote run under way, and the outcomes that one brought for cases not asked for yet, by their key here. */
  private batch: Promise<void> | null = null;
  private readonly brought = new Map<string, StepOutcome>();

  private readonly sideBySide: SideBySide | null;
  /** The captures that drive a desktop here beside batches. */
  private driving = 0;

  constructor(private readonly dependencies: CaptureDependencies) {
    const { sideBySide, log } = dependencies;
    this.sideBySide = sideBySide === undefined ? null : new SideBySide({ ...sideBySide, log });
  }

  /** Cancels batches that are still under way; called when a thread's run ended, however it did. */
  async stop(): Promise<void> {
    await this.sideBySide?.stop();
  }

  /** Captures a case; a remote machine takes some of the `waiting` ones, which come after it, along with it. */
  async run(context: StepContext, item: PlannedCase, waiting: readonly PlannedCase[] = []): Promise<StepOutcome> {
    this.running++;
    try {
      return await this.capture(context, item, waiting);
    } finally {
      if (--this.running === 0) this.reading = null;
    }
  }

  private async capture(context: StepContext, item: PlannedCase, waiting: readonly PlannedCase[]): Promise<StepOutcome> {
    const { paths, store, log } = this.dependencies;
    const changed = await this.dependencies.changedInputs(paths, context.options, context.fingerprints, captureInputs);
    if (changed.length > 0) {
      throw new SetupError(`Inputs changed since the thread started (${changed.join(", ")}); start a new thread.`);
    }
    const finished = this.sideBySide?.finished(context.threadId, item) ?? null;
    if (finished !== null) return finished;
    const isUnderWay = this.sideBySide?.isUnderWay(context.threadId, item) ?? false;
    const environment = context.fingerprints.remoteEnvironment ?? await this.readEnvironment(context, item);
    const stepKey = captureKey(item, await sha256File(item.fixturePath), environment, context.options, context.fingerprints);
    const early = this.brought.get(stepKey.key);
    if (early !== undefined) {
      this.brought.delete(stepKey.key);
      return early;
    }
    const recapture = context.options.recapture && context.mode === "run";
    const found = recapture || isUnderWay ? { found: "none" as const } : await this.lookup(context, item, stepKey.key);
    if (found.found === "valid") {
      log(`capture ${item.name}: reusing ${found.record.runFolder} from thread ${found.record.threadId} (status ${found.record.status}).`);
      return { case: item.name, status: found.record.status, runFolder: found.record.runFolder, key: found.record.key, reusedFrom: found.record.threadId };
    }
    if (context.mode === "reuse-only") {
      const why = found.found === "stale" ? `its record is stale: ${found.reason}` : "there is no completed capture with these inputs";
      throw new SetupError(`capture ${item.name}: ${why}; run the capture node first.`);
    }
    if (recapture) log(`capture ${item.name}: capturing again (--recapture).`);
    else if (found.found === "stale") log(`capture ${item.name}: capturing again because ${found.reason}.`);

    const remote = await this.remotely(context, item, waiting, environment);
    if (remote !== null) return remote;
    return this.here(context, item, stepKey);
  }

  /** Captures a case on this machine. */
  private async here(context: StepContext, item: PlannedCase, stepKey: StepKey): Promise<StepOutcome> {
    const { status, runFolder } = await runCaptureRunner({
      paths: this.dependencies.paths, host: this.dependencies.host, createScratchFolder: this.dependencies.createScratchFolder, options: context.options,
      selection: { cases: [item.name], captures: item.captureFilter }, subject: `capture ${item.name}`, uiTrees: true,
      ...(context.signal === undefined ? {} : { signal: context.signal }),
    });
    return this.record(context, item, stepKey, { status, runFolder });
  }

  /** The outcome of a case's run, whose record a later step with the same inputs reuses. */
  private async record(context: StepContext, item: PlannedCase, { key, lines }: StepKey, run: { readonly status: 0 | 1 | 2; readonly runFolder: string }): Promise<StepOutcome> {
    const { status, runFolder } = run;
    // The runner also matches `--case` against fixture file names, so it may have run more than the planned case.
    const covered = readDocument(join(runFolder, "coverage.json"), RunCasesSchema).cases.map((entry) => entry.case);
    if (covered.length !== 1 || covered[0] !== item.name) {
      throw new SetupError(`capture ${item.name} ran ${covered.length} cases (${covered.join(", ")}) in ${runFolder}, not only the planned one; nothing it wrote is recorded.`);
    }
    if (status !== 2) {
      await this.dependencies.store.save({ kind: "capture", key, keyLines: [...lines], case: item.name, runFolder, status, threadId: context.threadId },
        [...captureOutputs, ...filesUnder(runFolder, "captures"), ...filesUnder(runFolder, "ui-trees")], this.dependencies.now());
    }
    return { case: item.name, status, runFolder, key, reusedFrom: null };
  }

  private async keyIn(environment: string, { options, fingerprints }: StepContext, item: PlannedCase): Promise<StepKey> {
    return captureKey(item, await sha256File(item.fixturePath), environment, options, fingerprints);
  }

  /** The record of a case's capture in this machine's environment, else in the one that remote machines had last. */
  private async lookup(context: StepContext, item: PlannedCase, key: string): Promise<Lookup> {
    const { store, round } = this.dependencies;
    const found = await store.lookup("capture", key);
    const mayBeRemote = context.fingerprints.remoteEnvironment !== undefined || countedLibrary(this.dependencies.paths, context.options) !== null;
    const environment = round === undefined || !mayBeRemote ? null : round.environment();
    if (found.found === "valid" || environment === null) return found;
    const remote = await store.lookup("capture", (await this.keyIn(environment, context, item)).key);
    return remote.found === "valid" ? remote : found;
  }

  /**
   * The case's outcome from a remote machine, which captures the next waiting cases with it, or null when this machine
   * takes it. A thread that only covers looks for a free desktop each time; one that repairs keeps to its place. Each
   * case is compared within its own run, so one from a machine with another environment counts too.
   */
  private async remotely(context: StepContext, item: PlannedCase, waiting: readonly PlannedCase[], environment: string): Promise<StepOutcome | null> {
    const { round, paths } = this.dependencies;
    const library = countedLibrary(paths, context.options);
    const isFixed = context.fingerprints.remoteEnvironment !== undefined;
    if (isFixed && round === undefined) throw new SetupError(noRemotePlace);
    if (round === undefined || (!isFixed && (library === null || item.captureFilter !== null))) return null;
    if (this.sideBySide !== null && !isFixed && library !== null) {
      return this.sideBySide.outcome(context.threadId, this.hands(round, library, context), item, waiting, context.signal);
    }
    const own = (await this.keyIn(environment, context, item)).key;
    // Another lane's case may have started a run that takes this one along.
    while (this.batch !== null) await this.batch.catch(() => undefined);
    if (!this.brought.has(own)) {
      this.batch = this.takeBatch(round, library, context, item, waiting, environment).finally(() => { this.batch = null; });
      await this.batch;
    }
    const outcome = this.brought.get(own) ?? null;
    this.brought.delete(own);
    // Another lane's run may have failed meanwhile; this machine is not the thread's place.
    if (outcome === null && isFixed) throw new SetupError(`capture ${item.name}: no remote machine took it; resume the thread to ask again.`);
    return outcome;
  }

  private batchRequest(items: readonly PlannedCase[], library: string | null, options: RunOptions, signal: AbortSignal | undefined): RoundCaptureRequest {
    return {
      label: `capture ${items.length} cases from ${items[0]!.name}`, cases: items.map(({ name }) => name), captures: items[0]!.captureFilter,
      candidateExecutable: join(this.dependencies.paths.candidateApp, originalApp().executable), options, hasTrees: true, isSplit: true,
      ...(library === null ? {} : { countedLibrary: library }), ...(signal === undefined ? {} : { signal }),
    };
  }

  /** How the cases of a covering thread are captured side by side; each case's record is written as soon as its run is here. */
  private hands(round: Pick<RoundDesktop, "capture">, library: string, thread: StepContext): Hands {
    const { paths, changedInputs: changed } = this.dependencies;
    const requireInputs = async () => {
      const names = await changed(paths, thread.options, thread.fingerprints, captureInputs);
      if (names.length > 0) throw new SetupError(`Inputs changed since the thread started (${names.join(", ")}); start a new thread.`);
    };
    return {
      isKnown: async (item) => {
        if (thread.options.recapture) return false;
        const { key } = await this.keyIn(await this.readEnvironment(thread, item), thread, item);
        return (await this.lookup(thread, item, key)).found === "valid";
      },
      here: async (item, signal) => {
        await requireInputs();
        const context = { ...thread, signal };
        // Read again before each case, as no app of this step runs now.
        if (this.driving === 0) this.reading = null;
        this.driving++;
        try {
          return await this.here(context, item, await this.keyIn(await this.readEnvironment(context, item), context, item));
        } finally {
          this.driving--;
        }
      },
      there: async (items, signal, giveBack) => {
        try {
          await requireInputs();
          const taken = await round.capture({ ...this.batchRequest(items, library, thread.options, signal), isBeside: true, hasPlace: giveBack !== null });
          if (taken === null) return null;
          const outcomes: StepOutcome[] = [];
          for (const [index, run] of taken.runs.entries()) {
            outcomes.push(await this.record(thread, items[index]!, await this.keyIn(taken.environment, thread, items[index]!), run));
          }
          return outcomes;
        } finally {
          giveBack?.();
        }
      },
    };
  }

  private async takeBatch(
    round: Pick<RoundDesktop, "capture" | "captureThere">, library: string | null, context: StepContext, item: PlannedCase, waiting: readonly PlannedCase[], environment: string,
  ): Promise<void> {
    const { signal, options } = context;
    const items = [item];
    // A run takes one choice of captures for all its cases.
    for (const next of item.captureFilter === null ? waiting : []) {
      if (items.length === remoteBatch) break;
      if (next.captureFilter !== null) continue;
      const { key } = await this.keyIn(environment, context, next);
      if (this.brought.has(key) || (!options.recapture && (await this.lookup(context, next, key)).found === "valid")) continue;
      items.push(next);
    }
    const request = this.batchRequest(items, library, options, signal);
    const taken = context.fingerprints.remoteEnvironment === undefined ? await round.capture(request) : await round.captureThere(request);
    if (taken === null) return;
    for (const [index, run] of taken.runs.entries()) {
      const captured = items[index]!;
      const outcome = await this.record(context, captured, await this.keyIn(taken.environment, context, captured), run);
      this.brought.set((await this.keyIn(environment, context, captured)).key, outcome);
    }
  }

  /**
   * The captures of one step run together and the next step starts when they all ended; they share one reading of
   * the lanes' environments, taken before any of them drives a lane, instead of reading each lane once per capture.
   * A capture that starts while another still runs gets that reading, so no lane is read while an app runs in it.
   */
  private readEnvironment(context: StepContext, item: PlannedCase): Promise<string> {
    this.reading ??= readEnvironmentFingerprint(
      this.dependencies.paths, this.dependencies.host, this.dependencies.createScratchFolder, `environment ${item.name}`, context.signal,
    );
    return this.reading;
  }
}

/**
 * The capture runner's fingerprint of the machine and app environment, which decides the pixels, read on every desktop
 * lane side by side; lanes whose fingerprints differ would capture pixels that no step key or cache entry may mix. A lane
 * a loop paused is read too: it takes captures again as soon as it is unpaused, so its environment is checked with the others'.
 */
export async function readEnvironmentFingerprint(
  paths: WorkflowPaths, host: HostRunner, createScratchFolder: (prefix: string, parent?: string) => ScratchFolder, label: string, signal?: AbortSignal,
): Promise<string> {
  // A lane on another machine writes the file, so it lies where every lane sees it at the same path.
  const scratch = createScratchFolder("workflow-environment-", paths.laneScratch);
  try {
    const read = async (lane: string, index: number) => {
      const file = join(scratch.path, `environment-${index}.txt`);
      const exit = await host.run({
        resource: "cpu", lane, label: host.lanes.length === 1 ? label : `${label} on ${lane}`, command: "dotnet",
        args: [join(paths.captureTools, "Parity.Capture.dll"), ...appOptions(), "--environment-fingerprint-file", file], ...(signal === undefined ? {} : { signal }),
      });
      if (exit !== 0 || !existsSync(file)) throw new SetupError(`The capture runner could not fingerprint the environment of desktop lane ${lane} (exit ${exit}).`);
      const fingerprint = readFileSync(file, "utf8").trim();
      if (!/^[0-9a-f]{64}$/.test(fingerprint)) throw new SetupError(`The capture runner wrote an environment fingerprint that is not a SHA-256 on desktop lane ${lane}: '${fingerprint}'.`);
      return { lane, fingerprint };
    };
    // Every reading ends before the folder is removed, also when one fails.
    const settled = await Promise.allSettled(host.lanes.map(read));
    const failed = settled.find((result) => result.status === "rejected");
    if (failed !== undefined) throw failed.reason;
    const readings = settled.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
    if (new Set(readings.map((reading) => reading.fingerprint)).size > 1) {
      throw new SetupError(`The desktop lanes capture in different environments (${readings.map((reading) => `${reading.lane} ${reading.fingerprint}`).join(", ")}); give every lane the same screens, scale, Windows build, colour and text settings and app options.`);
    }
    return readings[0]!.fingerprint;
  } finally {
    scratch.remove();
  }
}

/** Fails a level or baseline capture whose run covered other cases than the selected ones: the runner also matches `--case` against fixture file names. */
export function requireCoveredCases(subject: string, runFolder: string, expected: readonly string[]): void {
  const covered = readDocument(join(runFolder, "coverage.json"), RunCasesSchema).cases.map((entry) => entry.case);
  const wanted = new Set(expected);
  if (covered.length !== wanted.size || covered.some((name) => !wanted.has(name))) {
    throw new SetupError(`${subject} ran ${covered.length} cases (${covered.join(", ")}) in ${runFolder}, not only the selected ${[...wanted].join(", ")}; nothing it wrote is used.`);
  }
}