import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { documentName } from "../app-text.js";
import { originalApp } from "../adapter.js";
import type { BranchGit } from "../git/branch-git.js";
import { recordedCandidateSha256 } from "../diagnosis/candidate-source.js";
import type { WorkflowPaths } from "../paths.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";
import type { LevelCaptureRequest } from "../widening/level-capture.js";
import { remotelyOrHere, type RemoteCaptures, type RemoteDesktop } from "./remote-desktop.js";

export type RoundDesktopDependencies = {
  readonly paths: WorkflowPaths;
  readonly desktop: Pick<RemoteDesktop, "captures" | "blocker">;
  /** Whether a command would get a desktop of this machine now. */
  readonly isFree: (signal?: AbortSignal) => Promise<boolean>;
  /** The project's git. */
  readonly git: BranchGit;
  readonly now: () => Date;
  readonly log: (line: string) => void;
};

/** A capture beside the thread's copy of the original that notes its methods. */
export type RoundCaptureRequest = Omit<LevelCaptureRequest, "candidateExecutable"> & {
  readonly countedLibrary: string;
  /** Whether each case gets a run of its own. */
  readonly isSplit?: boolean;
};

const EnvironmentSchema = z.strictObject({ environment: z.string().regex(/^[0-9a-f]{64}$/) });

/** How long this machine does the work alone after no remote one answered. */
const restMilliseconds = 60 * 60_000;

/**
 * The desktop work of a round that only covers, on remote machines while no desktop is free here.
 * Each piece compares the original with a copy of itself on one machine, so pieces of one round may
 * come from different ones.
 */
export class RoundDesktop {
  private restsUntil = 0;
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
    const { desktop, isFree, now, log } = this.dependencies;
    if (now().getTime() < this.restsUntil || (await isFree(request.signal))) return null;
    const { commit, blocker } = this.source(request);
    if (blocker !== null) {
      // Asked again for every case, and told once.
      if (blocker !== this.told)
        log(`The desktop is taken, and no remote machine can do the work: ${blocker}.`);
      this.told = blocker;
      return null;
    }
    this.told = null;
    const work = { ...request, candidateExecutable: "" };
    const taken = await remotelyOrHere<RemoteCaptures | null>(
      request.label,
      () => desktop.captures(work, commit),
      async () => null,
      log,
    );
    if (taken === null) {
      this.restsUntil = now().getTime() + restMilliseconds;
      return null;
    }
    const own = recordedCandidateSha256(this.dependencies.paths);
    if (taken.app !== own) {
      // It would be another one the next time, too.
      this.restsUntil = Infinity;
      log(
        `[${request.label}] the remote machine made another copy of the original ` +
          `(${taken.app.slice(0, 12)}, here ${own?.slice(0, 12)}), so its runs do not count.`,
      );
      return null;
    }
    writeDocument(this.environmentPath(), { environment: taken.environment });
    return taken;
  }

  /** The commit whose cases and data a remote machine takes, and why it cannot. */
  private source({ options }: RoundCaptureRequest) {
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
