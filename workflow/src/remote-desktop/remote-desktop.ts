import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, renameSync } from "node:fs";
import { dirname, isAbsolute, join, relative } from "node:path";
import type { TestOutcome, TestRequest } from "../goal/goal-host.js";
import type { BranchGit } from "../git/branch-git.js";
import type { ScratchFolder } from "../host/scratch-folder.js";
import type { SharedSlots } from "../host/shared-slots.js";
import type { RunOptions } from "../options/run-options.js";
import type { WorkflowPaths } from "../paths.js";
import { captureOutputs } from "../steps/capture-step.js";
import { listFiles, sha256File } from "../steps/fingerprint.js";
import { readDocument } from "../steps/read-document.js";
import type { LevelCaptureRequest } from "../widening/level-capture.js";
import { RemoteFailure, type GitHubRuns, type RemoteFiles } from "./github-runs.js";
import {
  answerFile,
  committedOverlay,
  noteMachine,
  RemoteAnswerSchema,
  runsFolder,
  sentAppFolder,
  type RemoteAnswer,
  type RemoteWork,
} from "./remote-request.js";
import { overlayDifference } from "./same-settings.js";

export type RemoteDesktopDependencies = {
  readonly paths: WorkflowPaths;
  readonly runs: Pick<GitHubRuns, "run" | "hasWorkflow">;
  /** The git of the harness's own repository. */
  readonly harnessGit: BranchGit;
  /** The places that all processes of this machine share, and how many there are. */
  readonly slots: Pick<SharedSlots, "acquire" | "tryAcquire">;
  readonly atOnce: number;
  readonly createScratchFolder: (prefix: string, parent?: string) => ScratchFolder;
  readonly now: () => Date;
  readonly log: (line: string) => void;
};

/** A run that a remote machine took, whose folder lies here among the others. */
export type BroughtRun = { readonly status: 0 | 1 | 2; readonly runFolder: string };

/** What a remote machine captured: in which environment, and with which second app. */
export type RemoteCaptures = {
  readonly environment: string;
  /** The SHA-256 of the second app's executable. */
  readonly app: string;
  readonly runs: readonly BroughtRun[];
};

/** What the harness's part of a remote run is made of. */
const harnessFolders = ["contracts", "parity", "workflow/src", "package-lock.json"];

/** How often a remote run that brought no answer is started before this machine does the work. */
const tries = 2;

/** The files of an app's folder as a commit holds them; its symbols do not change what it does. */
function appFiles(folder: string): RemoteFiles {
  const names = listFiles(folder, false).filter((name) => !name.toLowerCase().endsWith(".pdb"));
  return Object.fromEntries(
    names.map((name) => [`${sentAppFolder}/${name}`, { path: join(folder, name) }]),
  );
}

/** Desktop work on a remote machine, each piece whole on one of them. */
export class RemoteDesktop {
  constructor(private readonly dependencies: RemoteDesktopDependencies) {}

  /** Why no work of `commit` can go to a remote machine now, or null when it can. */
  blocker(commit: string, { settingsOverlay }: Pick<RunOptions, "settingsOverlay">): string | null {
    const { paths, runs, harnessGit } = this.dependencies;
    if (!runs.hasWorkflow(commit)) return "the project has no workflow for it";
    const known = harnessGit(["branch", "--remotes", "--contains", "HEAD", "--list", "origin/*"]);
    if (known.trim() === "") return "GitHub does not have the harness's commit";
    // With the checkout's line endings: some of its files are written with CRLF.
    const edits = harnessGit(["status", "--porcelain", "-uno", "--", ...harnessFolders], {
      userSettings: true,
    });
    if (edits.trim() !== "") return "the harness has edits here that GitHub does not have";
    return overlayDifference(settingsOverlay, join(paths.repositoryRoot, committedOverlay));
  }

  /** A place for work that leaves one of them to others, or null when none is free now. */
  furtherPlace(): (() => void) | null {
    const { slots, atOnce } = this.dependencies;
    return slots.tryAcquire(atOnce - 1);
  }

  /** A level capture with the app built from `commit`; the run's folder is brought here. */
  async capture(request: LevelCaptureRequest, commit: string): Promise<BroughtRun> {
    return (await this.captures(request, commit)).runs[0]!;
  }

  /**
   * The cases of a request in one run, or with `isSplit` in one of their own each, with the app
   * built from `commit`, with `sendsApp` the executable of the request, or a counting copy of the
   * original. The runs' folders are brought here.
   */
  async captures(
    request: LevelCaptureRequest & {
      readonly isSplit?: boolean;
      readonly sendsApp?: boolean;
      /** Whether the caller holds a place for the work. */
      readonly hasPlace?: boolean;
    },
    commit: string,
  ): Promise<RemoteCaptures> {
    const { options, cases, captures, label, signal, countedLibrary, isSplit = false } = request;
    const sent = request.sendsApp === true ? request.candidateExecutable : null;
    const { repositoryRoot } = this.dependencies.paths;
    const caseFile = relative(repositoryRoot, options.caseFile).replaceAll("\\", "/");
    if (isAbsolute(caseFile) || caseFile.startsWith("../"))
      throw new RemoteFailure(`${options.caseFile} lies outside the project`);
    const work: RemoteWork = {
      kind: "capture",
      cases: [...cases],
      captures: captures === null ? null : [...captures],
      caseFile,
      hasOverlay: options.settingsOverlay !== null,
      threshold: options.threshold,
      isOriginalStored: options.canonicalCache !== null,
      app:
        countedLibrary !== undefined
          ? { kind: "counting", library: countedLibrary }
          : { kind: sent === null ? "built" : "sent" },
      hasTrees: request.hasTrees === true,
      isSplit,
    };
    const files = {
      [caseFile]: readFileSync(options.caseFile, "utf8"),
      ...(sent === null ? {} : appFiles(dirname(sent))),
    };
    const sentSha256 = sent === null ? null : await sha256File(sent);
    return this.work(label, work, commit, files, signal, ({ result, environment }, folder) => {
      if (result.kind !== "capture") throw new RemoteFailure(`${label}: the answer is of no capture`);
      if (sentSha256 !== null && result.app !== sentSha256)
        throw new RemoteFailure(`${label}: the answer is of another app than the one sent`);
      const expected = isSplit ? cases.length : 1;
      if (result.runs.length !== expected)
        throw new RemoteFailure(`${label}: ${result.runs.length} runs came for ${expected}`);
      const runs = result.runs.map(({ status, run }) => {
        const brought = join(folder, runsFolder, run);
        const missing = captureOutputs.filter((name) => !existsSync(join(brought, name)));
        if (missing.length > 0)
          throw new RemoteFailure(`${label}: ${missing.join(", ")} is missing`);
        const runFolder = join(repositoryRoot, "out", "runs", run);
        if (existsSync(runFolder)) throw new RemoteFailure(`${label}: ${runFolder} exists already`);
        return { status: status as 0 | 1 | 2, brought, runFolder };
      });
      // Only a whole answer leaves anything here.
      for (const { brought, runFolder } of runs) {
        noteMachine(brought, environment);
        renameSync(brought, runFolder);
      }
      const taken = runs.map(({ status, runFolder }) => ({ status, runFolder }));
      return { environment, app: result.app, runs: taken };
    }, request.hasPlace === true);
  }

  /** A run of a test project that opens windows, built from `commit`. */
  async test({ label, project, filter, signal }: TestRequest, commit: string): Promise<TestOutcome> {
    const work: RemoteWork = { kind: "tests", project, filter: filter ?? null };
    return this.work(label, work, commit, {}, signal, ({ result }) => {
      if (result.kind !== "tests") throw new RemoteFailure(`${label}: the answer is of no tests`);
      return result.outcome as TestOutcome;
    });
  }

  /** The environment of a remote machine, which gets the commit's harness ready and does no more. */
  environment(label: string, commit: string, signal?: AbortSignal): Promise<string> {
    const work: RemoteWork = { kind: "environment" };
    return this.work(label, work, commit, {}, signal, ({ environment }) => environment);
  }

  private async work<T>(
    label: string,
    work: RemoteWork,
    commit: string,
    files: RemoteFiles,
    signal: AbortSignal | undefined,
    take: (answer: RemoteAnswer, folder: string) => T,
    hasPlace = false,
  ): Promise<T> {
    const { paths, runs, harnessGit, slots, atOnce, createScratchFolder, now } = this.dependencies;
    const release = hasPlace ? () => undefined : await slots.acquire(atOnce, label, { signal });
    // Beside the runs, so that a run's folder is only renamed.
    const scratch = createScratchFolder("remote-answer-", join(paths.repositoryRoot, "out", "runs"));
    try {
      const time = now().toISOString().replace(/\D/g, "").slice(0, 14);
      const id = `${time}-${randomBytes(4).toString("hex")}`;
      const folder = join(scratch.path, "answer");
      await runs.run({
        request: { id, label, work },
        commit,
        harness: harnessGit(["rev-parse", "HEAD"]).trim(),
        files,
        folder,
        ...(signal === undefined ? {} : { signal }),
      });
      const answer = this.read(join(folder, answerFile));
      if (answer.id !== id) throw new RemoteFailure(`${label}: the answer is of another request`);
      return take(answer, folder);
    } finally {
      release();
      scratch.remove();
    }
  }

  private read(path: string): RemoteAnswer {
    try {
      return readDocument(path, RemoteAnswerSchema);
    } catch (error) {
      throw new RemoteFailure((error as Error).message);
    }
  }
}

/**
 * Does the work remotely, once more when a run brought no answer, and then here. Each answer is of
 * one machine alone, so this machine starts the work from its beginning.
 */
export async function remotelyOrHere<T>(
  label: string,
  remotely: () => Promise<T>,
  here: () => Promise<T>,
  log: (line: string) => void,
): Promise<T> {
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      return await remotely();
    } catch (error) {
      if (!(error instanceof RemoteFailure)) throw error;
      const next = attempt < tries ? "it is started once more" : "this machine does the work";
      log(`[${label}] no answer from the remote machine, ${next}: ${error.message}`);
    }
  }
  return here();
}
