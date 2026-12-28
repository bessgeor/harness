import { join } from "node:path";
import type { HostRunner } from "../host/host-runner.js";
import type { ScratchFolder } from "../host/scratch-folder.js";
import type { RunOptions } from "../options/run-options.js";
import type { WorkflowPaths } from "../paths.js";
import { adapter, originalApp } from "../adapter.js";
import type { RoundDesktop } from "../remote-desktop/round-desktop.js";
import { hostLevelCapture } from "../widening/level-capture.js";

export type CheckCaptureRequest = {
  readonly cases: readonly string[];
  readonly captures: readonly string[];
  readonly options: RunOptions;
  /** The environment of the remote machines that take it, when they are the thread's place. */
  readonly remoteEnvironment?: string;
  readonly signal?: AbortSignal;
};

/** Runs one capture of the named cases and captures and returns its status and run folder. */
export type CheckCapture = (request: CheckCaptureRequest) => Promise<{ readonly status: 0 | 1 | 2; readonly runFolder: string }>;

/**
 * The check capture on the desktop lane: one capture runner call with the thread's case file, overlay, threshold
 * and canonical cache, made like the capture step's. It never reuses a recorded capture step.
 */
export function hostCheckCapture(paths: WorkflowPaths, host: HostRunner, createScratchFolder: (prefix: string, parent?: string) => ScratchFolder, round: RoundDesktop | null = null): CheckCapture {
  const capture = hostLevelCapture(paths, host, createScratchFolder, null, round);
  return (request) => capture({ ...request, label: "diagnosis check capture", candidateExecutable: join(paths.candidateApp, originalApp().executable) });
}
