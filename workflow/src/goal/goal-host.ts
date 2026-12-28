import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { blockFilesComparer, type FilesComparer } from "../blocks/compare-files.js";
import type { InstrumentRequest } from "../coverage/coverage-service.js";
import type { HostRunner } from "../host/host-runner.js";
import { SetupError } from "../host/setup-error.js";
import { stopAppsArguments, stopAppsUnder } from "../host/stray-apps.js";
import type { WorkflowPaths } from "../paths.js";
import type { AttemptBuild } from "../repair/attempt-host.js";
import { fingerprintFiles } from "../steps/fingerprint.js";
import { readDocument } from "../steps/read-document.js";
import { remotelyOrHere } from "../remote-desktop/remote-desktop.js";
import type { RunOptions } from "../options/run-options.js";
import type { LevelCapture, RemoteWork } from "../widening/level-capture.js";
import { isModelMeasure, type SourceGoal } from "./goal-file.js";
import { measureGoal } from "./goal-measure.js";
import type { MeasureReport } from "./model-assessment.js";

export type GoalMeasureRequest = {
  readonly label: string;
  /** The built app's folder, with the goal's library in it. */
  readonly app: string;
  /** The folder of the source it was built from; the project's where only the app is read. */
  readonly source: string;
  readonly goal: SourceGoal;
  readonly output: string;
  readonly signal?: AbortSignal;
};

export type TestRequest = {
  readonly label: string;
  /** The source tree the tests are built from. */
  readonly source: string;
  readonly project: string;
  readonly desktop: boolean;
  /** Which of its tests run, as `dotnet test --filter` takes it; all without one. */
  readonly filter?: string;
  /** The commit of the source, for a run on a remote machine. */
  readonly remoteCommit?: string;
  /** Where logs and results go; the desktop lanes must see it at the same path. */
  readonly folder: string;
  readonly signal?: AbortSignal;
};

/** What a test project showed: passed, or why not. */
export type TestOutcome =
  | {
      readonly passed: true;
      readonly tests: number;
      /** How many were skipped, where the run is all that shows it. */
      readonly skipped?: number;
      /** The full names of the methods whose tests passed. */
      readonly names: readonly string[];
    }
  | {
      readonly passed: false;
      readonly stage: "build" | "tests";
      readonly failures: readonly string[];
      /** The names alone of the tests that failed; none for a build. */
      readonly names?: readonly string[];
    };

/** The machine that does a step's desktop work, all of it. */
export type StepPlace = "here" | "remote";

/** The host work of a goal's steps. */
export interface GoalHost {
  /** Where desktop work with the app of `commit` goes: here while a desktop is free, else elsewhere. */
  place(commit: string, options: RunOptions, signal?: AbortSignal): Promise<StepPlace>;
  /** Builds the harness's own tool that measures the goal, where it is one that has to be built. */
  prepare(goal: SourceGoal, signal?: AbortSignal): Promise<void>;
  /**
   * Measures a build with the goal's block; a string says why it cannot be, such as a missing root
   * type.
   */
  measure(request: GoalMeasureRequest): Promise<MeasureReport | string>;
  /** Builds the tool that makes a library note which of its methods run, and identifies it. */
  prepareInstrument(signal?: AbortSignal): Promise<string>;
  instrument(request: InstrumentRequest): Promise<void>;
  readonly build: AttemptBuild;
  readonly capture: LevelCapture;
  /** Compares files the build saved with those expected. */
  readonly compareFiles: FilesComparer;
  test(request: TestRequest): Promise<TestOutcome>;
  /** Stops test programs that a killed run left in a source tree, whose files they hold. */
  stopTests(source: string): void;
}

/** At most this many failed tests, or characters of a build log, are shown to the developer. */
const shownFailures = 20;
const shownLog = 12_000;

/** Runs of a test project before its failures count, and how long one test may take. */
export const testRounds = 3;
const hangTimeout = "15min";

const entities: Readonly<Record<string, string>> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&amp;": "&",
  "&#xD;": "",
  "&#xA;": "\n",
};
const plain = (text: string) =>
  text.replace(/&(?:lt|gt|quot|apos|amp|#xD|#xA);/g, (found) => entities[found]!);

/**
 * The failed tests of a results file, by name with their message, and how many ran; a skipped test
 * did not run.
 */
export function readTestResults(trx: string): {
  readonly tests: number;
  readonly failed: ReadonlyMap<string, string>;
  /** The full names of the methods whose tests all passed. */
  readonly passed: readonly string[];
} {
  // A result shows a test's display name; its definition says which method it is.
  const methods = new Map<string, string>();
  for (const [unit] of trx.matchAll(/<UnitTest\b[\s\S]*?<\/UnitTest>/g)) {
    const id = /^<UnitTest\b[^>]*\sid="([^"]*)"/.exec(unit)?.[1];
    const method = /<TestMethod\b[^>]*/.exec(unit)?.[0] ?? "";
    const className = /\sclassName="([^"]*)"/.exec(method)?.[1];
    const name = /\sname="([^"]*)"/.exec(method)?.[1];
    if (id !== undefined && className !== undefined && name !== undefined)
      methods.set(id, plain(`${className}.${name}`));
  }
  const passed = new Set<string>();
  const others = new Set<string>();
  const failed = new Map<string, string>();
  let tests = 0;
  for (const found of trx.matchAll(
    /<UnitTestResult\b([^>]*?)(\/>|>([\s\S]*?)<\/UnitTestResult>)/g,
  )) {
    const [, attributes = "", , body = ""] = found;
    const method = methods.get(/\btestId="([^"]*)"/.exec(attributes)?.[1] ?? "");
    const isPassed = /\boutcome="Passed"/.test(attributes);
    if (method !== undefined) (isPassed ? passed : others).add(method);
    if (/\boutcome="NotExecuted"/.test(attributes)) continue;
    tests++;
    if (isPassed) continue;
    const name = plain(/\btestName="([^"]*)"/.exec(attributes)?.[1] ?? "a test without a name");
    failed.set(
      name,
      plain(/<Message>([\s\S]*?)<\/Message>/.exec(body)?.[1] ?? "no message").trim(),
    );
  }
  return { tests, failed, passed: [...passed].filter((name) => !others.has(name)) };
}

/** The tests that a run which crashed or was stopped had begun, from its sequence files. */
export function unfinishedTests(folder: string): string[] {
  if (!existsSync(folder)) return [];
  const found = new Set<string>();
  for (const entry of readdirSync(folder, { recursive: true, encoding: "utf8" })) {
    if (!/^Sequence_.*\.xml$/.test(basename(entry))) continue;
    for (const [test] of readFileSync(join(folder, entry), "utf8").matchAll(/<Test\b[^>]*>/g)) {
      const name = /\bDisplayName="([^"]*)"/.exec(test)?.[1] ?? /\bName="([^"]*)"/.exec(test)?.[1];
      if (/\bCompleted="False"/.test(test) && name !== undefined) found.add(plain(name));
    }
  }
  return [...found];
}

/** The errors of a build log, or its end when it names none. */
export function buildErrors(log: string): string {
  const errors = [
    ...new Set(
      log
        .split(/\r?\n/)
        .filter((line) => /\berror\b/i.test(line))
        .map((line) => line.trim()),
    ),
  ];
  const text = errors.length === 0 ? log.slice(-shownLog) : errors.join("\n");
  return text.length <= shownLog ? text : `${text.slice(0, shownLog)}\n[cut]`;
}

/** Remote machines for the desktop work of a step, and whether this one's desktop is free. */
export type GoalElsewhere = RemoteWork & {
  readonly isFree: (signal?: AbortSignal) => Promise<boolean>;
};

/** The goal's work on this machine: the dotnet tools in the CPU pool, windows on a desktop lane. */
export class ProcessGoalHost implements GoalHost {
  readonly compareFiles: FilesComparer;

  constructor(
    private readonly paths: WorkflowPaths,
    private readonly host: HostRunner,
    readonly build: AttemptBuild,
    readonly capture: LevelCapture,
    private readonly stopStrayApps: (folder: string) => void = stopAppsUnder,
    private readonly elsewhere: GoalElsewhere | null = null,
  ) {
    this.compareFiles = blockFilesComparer(paths.harnessRoot, paths.repositoryRoot);
  }

  async place(commit: string, options: RunOptions, signal?: AbortSignal): Promise<StepPlace> {
    if (this.elsewhere === null || (await this.elsewhere.isFree(signal))) return "here";
    const { desktop, log } = this.elsewhere;
    const blocker = desktop.blocker(commit, options);
    if (blocker === null) return "remote";
    log(`The desktop is taken, and no remote machine can do the work: ${blocker}.`);
    return "here";
  }

  private tool(name: string): string {
    return join(this.paths.harnessRoot, "parity", "src", name);
  }

  private program(name: string): string {
    return join(this.tool(name), "bin", "Release", "net10.0", `${name}.dll`);
  }

  async prepare({ measure }: SourceGoal, signal?: AbortSignal): Promise<void> {
    if (isModelMeasure(measure)) await this.buildTool("Parity.ModelClosure", signal);
  }

  private async buildTool(name: string, signal: AbortSignal | undefined): Promise<void> {
    const status = await this.dotnet(
      `build ${name}`,
      [
        "build",
        join(this.tool(name), `${name}.csproj`),
        "-c",
        "Release",
        "--nologo",
        "-v",
        "quiet",
      ],
      signal,
    );
    if (status !== 0) throw new SetupError(`The ${name} build failed (exit ${status}).`);
  }

  async prepareInstrument(signal?: AbortSignal): Promise<string> {
    await this.buildTool("Parity.ModelReach", signal);
    const program = this.program("Parity.ModelReach");
    return fingerprintFiles(dirname(program), [basename(program), "Parity.ReachProbe.dll"]);
  }

  async instrument({ label, app, library, output, signal }: InstrumentRequest): Promise<void> {
    const status = await this.dotnet(
      label,
      [this.program("Parity.ModelReach"), "--app", app, "--library", library, "--output", output],
      signal,
    );
    if (status !== 0)
      throw new SetupError(`${label} exited with ${status} (see its output above).`);
  }

  measure({ label: _, ...request }: GoalMeasureRequest): Promise<MeasureReport | string> {
    const { harnessRoot: harness, repositoryRoot: project } = this.paths;
    return measureGoal({ ...request, harness, project });
  }

  stopTests(source: string): void {
    this.stopStrayApps(source);
  }

  test(request: TestRequest): Promise<TestOutcome> {
    const { remoteCommit } = request;
    if (this.elsewhere === null || remoteCommit === undefined) return this.testHere(request);
    const { desktop, log } = this.elsewhere;
    return remotelyOrHere(
      request.label,
      () => desktop.test(request, remoteCommit),
      () => this.testHere(request),
      log,
    );
  }

  private async testHere(request: TestRequest): Promise<TestOutcome> {
    const { label, folder, signal } = request;
    const name = basename(request.project, ".csproj");
    const project = join(request.source, request.project);
    if (!existsSync(project))
      return { passed: false, stage: "build", failures: [`${request.project} is missing`] };
    mkdirSync(folder, { recursive: true });
    const log = join(folder, `${name}.log`);
    const built = await this.dotnet(
      `${label} build`,
      [
        "build",
        project,
        "-c",
        "Release",
        "--nologo",
        "-v",
        "quiet",
        `-flp:LogFile=${log};Verbosity=minimal;Encoding=UTF-8`,
      ],
      signal,
    );
    if (built !== 0) {
      const text = existsSync(log) ? readFileSync(log, "utf8") : `the build exited with ${built}`;
      return { passed: false, stage: "build", failures: [buildErrors(text)] };
    }
    // Something else may disturb a run, so one clean run of a few is enough. Tests that fail in every
    // run are the change's doing, and so is whatever the last one shows when no run is clean.
    const failures: ReadonlyMap<string, string>[] = [];
    let shown: [string, string][] = [];
    for (let round = 1; round <= testRounds; round++) {
      const { tests, failed, passed } = await this.run(request, name, round);
      if (failed.size === 0) return { passed: true, tests, names: passed };
      failures.push(failed);
      const always = [...failed].filter(([test]) => failures.every((run) => run.has(test)));
      shown = always.length > 0 ? always : [...failed];
      if (round > 1 && always.length > 0) break;
    }
    const more = shown.length > shownFailures ? [`and ${shown.length - shownFailures} more`] : [];
    return {
      passed: false,
      stage: "tests",
      names: shown.map(([test]) => test),
      failures: [
        ...shown
          .slice(0, shownFailures)
          .map(([test, message]) => `${test}: ${message.slice(0, 1500)}`),
        ...more,
      ],
    };
  }

  private async run(
    request: TestRequest,
    name: string,
    round: number,
  ): Promise<ReturnType<typeof readTestResults>> {
    const folder = join(request.folder, `${name}-${round}`);
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    const results = join(folder, "results.trx");
    let status: number;
    try {
      status = await this.host.run({
        resource: request.desktop ? "desktop" : "cpu",
        label: request.label,
        command: "dotnet",
        args: [
          "test",
          join(request.source, request.project),
          "-c",
          "Release",
          "--no-build",
          "--nologo",
          ...(request.filter === undefined ? [] : ["--filter", request.filter]),
          "--logger",
          `trx;LogFileName=${basename(results)}`,
          "--results-directory",
          folder,
          // An endless loop or a dialog nobody answers would hold the desktop for good.
          "--blame-hang-timeout",
          hangTimeout,
          "--blame-hang-dump-type",
          "none",
        ],
        ...(request.signal === undefined ? {} : { signal: request.signal }),
      });
    } finally {
      // The test program outlives a run that was stopped, and keeps its windows and files.
      this.stopStrayApps(request.source);
    }
    if (status !== 0 && request.desktop) await this.stopOnLanes(request);
    const read = existsSync(results)
      ? readTestResults(readFileSync(results, "utf8"))
      : { tests: 0, failed: new Map<string, string>(), passed: [] };
    const failed = new Map(read.failed);
    for (const test of unfinishedTests(folder))
      failed.set(test, `did not finish: it crashed or was stopped after ${hangTimeout}`);
    if (read.tests === 0 && failed.size === 0) failed.set(name, `no test ran (exit ${status})`);
    if (status !== 0 && failed.size === 0)
      failed.set(name, `the test run exited with ${status} although no test failed`);
    return { tests: read.tests, failed, passed: read.passed };
  }

  /** Stops what a failed run left on another lane, whose session only a command there can reach. */
  private async stopOnLanes({ label, source, signal }: TestRequest): Promise<void> {
    if (this.host.lanes.length < 2) return;
    for (const lane of this.host.lanes)
      await this.host.run({
        resource: "cpu",
        lane,
        label: `${label} cleanup`,
        command: "powershell.exe",
        args: stopAppsArguments(source),
        ...(signal === undefined ? {} : { signal }),
      });
  }

  private dotnet(
    label: string,
    args: readonly string[],
    signal: AbortSignal | undefined,
  ): Promise<number> {
    return this.host.run({
      resource: "cpu",
      label,
      command: "dotnet",
      args,
      ...(signal === undefined ? {} : { signal }),
    });
  }
}
