import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { documentName } from "../app-text.js";
import { originalApp } from "../adapter.js";
import type { BranchGit } from "../git/branch-git.js";
import { recordedCandidateSha256 } from "../diagnosis/candidate-source.js";
import { SetupError } from "../host/setup-error.js";
import type { RunOptions } from "../options/run-options.js";
import type { WorkflowPaths } from "../paths.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";
import type { LevelCaptureRequest } from "../widening/level-capture.js";
import { RemoteFailure } from "./github-runs.js";
import {
  remotelyOrHere,
  type BroughtRun,
  type RemoteCaptures,
  type RemoteDesktop,
} from "./remote-desktop.js";

export type RoundDesktopDependencies = {
  readonly paths: WorkflowPaths;
  readonly desktop: Pick<RemoteDesktop, "captures" | "environment" | "blocker" | "furtherPlace">;
  /** Whether a command would get a desktop of this machine now. */
  readonly isFree: (signal?: AbortSignal) => Promise<boolean>;
  /** Waits, or rejects once the signal aborts. */
  readonly delay: (milliseconds: number, signal: AbortSignal | undefined) => Promise<void>;
  /** The project's git. */
  readonly git: BranchGit;
  readonly now: () => Date;
  readonly log: (line: string) => void;
};

/** A capture with the request's executable, or with `countedLibrary` a copy of the original that notes its methods. */
export type RoundCaptureRequest = LevelCaptureRequest & {
  /** Whether each case gets a run of its own. */
  readonly isSplit?: boolean;
  /** Whether it goes to a remote machine also while a desktop is free here, since this machine has other work. */
  readonly isBeside?: boolean;
  /** Whether the caller holds a place for it (`furtherPlace`). */
  readonly hasPlace?: boolean;
};

const EnvironmentSchema = z.strictObject({ environment: z.string().regex(/^[0-9a-f]{64}$/) });

/** How often a thread's piece is taken until the machine has the thread's environment. */
const environmentTries = 3;

/** The waits, in minutes, before a thread whose place is remote asks again after no answer. */
const waits = [10, 30, 60, 60, 60, 60, 60];

/** The request with its app sent along, unless the remote machine makes the copy itself. */
const sending = (request: RoundCaptureRequest) => ({
  ...request,
  sendsApp: request.countedLibrary === undefined,
});

/** How long this machine does the work alone after no remote one answered. */
const restMilliseconds = 60 * 60_000;

/**
 * A round's desktop work on remote machines. Pieces that are judged within one run go there while no
 * desktop is free here (`capture`), so those of one round may come from different machines. A thread
 * that compares its runs with each other has one place, chosen at its start (`chooseEnvironment`).
 */
export class RoundDesktop {
  private restsUntil = 0;
  /** Whether remote machines make another copy of the original; an app that is sent is not concerned. */
  private hasOtherCopy = false;
  private told: string | null = null;

  constructor(private readonly dependencies: RoundDesktopDependencies) {}

  /** The environment that remote machines had last, or null before the first answer. */
  environment(): string | null {
    const path = this.environmentPath();
    return existsSync(path) ? readDocument(path, EnvironmentSchema).environment : null;
  }

  private environmentPath(): string {
    return join(this.dependencies.paths.workflowFolder, "remote-environment.json");
  }

  /** The runs a remote machine took, or null when this machine has to do the work. */
  async capture(request: RoundCaptureRequest): Promise<RemoteCaptures | null> {
    const { desktop, log } = this.dependencies;
    if (request.countedLibrary !== undefined && this.hasOtherCopy) return null;
    const work = (commit: string) => desktop.captures(sending(request), commit);
    const { label, options, signal } = request;
    const taken =
      request.isBeside === true
        ? await this.whileAnswered(label, options, work)
        : await this.whileTaken(label, options, signal, work);
    if (taken === null) return null;
    const own = recordedCandidateSha256(this.dependencies.paths);
    if (request.countedLibrary !== undefined && taken.app !== own) {
      // It would be another one the next time, too.
      this.hasOtherCopy = true;
      log(
        `[${request.label}] the remote machine made another copy of the original ` +
          `(${taken.app.slice(0, 12)}, here ${own?.slice(0, 12)}), so its runs do not count.`,
      );
      return null;
    }
    writeDocument(this.environmentPath(), { environment: taken.environment });
    return taken;
  }

  /** A place for one more batch of a round, or null when only the one left to other work is free. */
  furtherPlace(): (() => void) | null {
    return this.dependencies.desktop.furtherPlace();
  }

  /**
   * The environment of the remote machines that a thread which starts now has as its place, or null
   * when this machine is its place, or when it compares no runs with each other and needs none.
   */
  async chooseEnvironment(options: RunOptions, signal?: AbortSignal): Promise<string | null> {
    if (options.only !== null || options.goal?.coverage != null) return null;
    const label = "environment of a remote machine";
    return this.whileTaken(label, options, signal, (commit) =>
      this.dependencies.desktop.environment(label, commit, signal),
    );
  }

  /** What a remote machine answers while no desktop is free here, else null. */
  private async whileTaken<T>(
    label: string,
    options: RunOptions,
    signal: AbortSignal | undefined,
    work: (commit: string) => Promise<T>,
  ): Promise<T | null> {
    const { isFree, now } = this.dependencies;
    if (now().getTime() < this.restsUntil || (await isFree(signal))) return null;
    return this.whileAnswered(label, options, work);
  }

  /** What a remote machine answers, or null when none can do the work or none answered lately. */
  private async whileAnswered<T>(
    label: string,
    options: RunOptions,
    work: (commit: string) => Promise<T>,
  ): Promise<T | null> {
    const { now, log } = this.dependencies;
    if (now().getTime() < this.restsUntil) return null;
    const { commit, blocker } = this.source(options);
    if (blocker !== null) {
      // Asked again for every case, and told once.
      if (blocker !== this.told)
        log(`The desktop is taken, and no remote machine can do the work: ${blocker}.`);
      this.told = blocker;
      return null;
    }
    this.told = null;
    const answer = await remotelyOrHere<T | null>(
      label,
      () => work(commit),
      async () => null,
      log,
    );
    if (answer === null) this.restsUntil = now().getTime() + restMilliseconds;
    return answer;
  }

  /** The runs of a thread whose place is remote, in whatever environment a machine has. */
  async captureThere(request: RoundCaptureRequest): Promise<RemoteCaptures> {
    const { desktop, delay, log } = this.dependencies;
    const { commit, blocker } = this.source(request.options);
    if (blocker !== null)
      throw new SetupError(`${request.label}: no remote machine can go on with the thread: ${blocker}.`);
    for (const wait of [...waits, null]) {
      try {
        const taken = await desktop.captures(sending(request), commit);
        writeDocument(this.environmentPath(), { environment: taken.environment });
        return taken;
      } catch (error) {
        if (!(error instanceof RemoteFailure)) throw error;
        const next = wait === null ? "that was the last try" : `asking again in ${wait} minutes`;
        log(`[${request.label}] no answer from the remote machine, ${next}: ${error.message}`);
        if (wait !== null) await delay(wait * 60_000, request.signal);
      }
    }
    throw new SetupError(`${request.label}: remote machines gave no answer for hours; resume later.`);
  }

  /**
   * One run in the environment of a thread. When no machine has it any more, the last run is
   * returned as one that failed to execute, since it shows nothing about the thread's others.
   */
  async captureIn(environment: string, request: RoundCaptureRequest): Promise<BroughtRun> {
    for (let attempt = 1; ; attempt++) {
      const taken = await this.captureThere(request);
      const run = taken.runs[0]!;
      if (taken.environment === environment) return run;
      this.dependencies.log(
        `[${request.label}] ${run.runFolder} was taken in another environment than the thread's.`,
      );
      if (attempt === environmentTries) return { ...run, status: 2 };
    }
  }

  /** The commit whose cases and data a remote machine takes, and why it cannot. */
  private source(options: RunOptions) {
    const { desktop, git } = this.dependencies;
    const commit = git(["rev-parse", "HEAD"]).trim();
    // The app's source does not matter here: both apps are the released one.
    const user = { userSettings: true };
    const edits =
      git(["status", "--porcelain", "--", "parity/fixtures"], user) +
      git(["status", "--porcelain", "-uno", "--", originalApp().originalFolder], user);
    const blocker =
      edits.trim() === ""
        ? desktop.blocker(commit, options)
        : `the project's ${documentName}s or data have edits here that no commit has`;
    return { commit, blocker };
  }
}
