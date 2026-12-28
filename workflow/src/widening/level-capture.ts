import type { HostRunner } from "../host/host-runner.js";
import type { ScratchFolder } from "../host/scratch-folder.js";
import type { RunOptions } from "../options/run-options.js";
import type { WorkflowPaths } from "../paths.js";
import { remotelyOrHere, type RemoteDesktop } from "../remote-desktop/remote-desktop.js";
import { runCaptureRunner } from "../steps/capture-step.js";

/** Remote machines for desktop work, and where what happens to it is told. */
export type RemoteWork = { readonly desktop: Pick<RemoteDesktop, "capture" | "test" | "blocker">; readonly log: (line: string) => void };

export type LevelCaptureRequest = {
  readonly label: string;
  readonly cases: readonly string[];
  /** The captures, or null for every capture of the cases. */
  readonly captures: readonly string[] | null;
  readonly candidateExecutable: string;
  readonly options: RunOptions;
  /** The commit the executable was built from, for a capture that a remote machine takes with a build of its own. */
  readonly remoteCommit?: string;
  readonly signal?: AbortSignal;
};

/**
 * Captures the named cases with an executable as candidate and returns the run's status and folder. A run with a `remoteCommit`
 * names the remote machine that took it (`machineOf`), or none when no remote machine answered and this one did.
 */
export type LevelCapture = (request: LevelCaptureRequest) => Promise<{ readonly status: 0 | 1 | 2; readonly runFolder: string }>;

/** A level or baseline capture on the desktop lane: one capture runner call made like every other, never a recorded step. */
export function hostLevelCapture(paths: WorkflowPaths, host: HostRunner, createScratchFolder: (prefix: string, parent?: string) => ScratchFolder,
  remote: RemoteWork | null = null): LevelCapture {
  const here: LevelCapture = (request) => runCaptureRunner({
    paths, host, createScratchFolder, options: request.options, selection: { cases: request.cases, captures: request.captures },
    candidateExecutable: request.candidateExecutable, subject: request.label, ...(request.signal === undefined ? {} : { signal: request.signal }),
  });
  return (request) => {
    const { remoteCommit } = request;
    if (remote === null || remoteCommit === undefined) return here(request);
    return remotelyOrHere(request.label, () => remote.desktop.capture(request, remoteCommit), () => here(request), remote.log);
  };
}
