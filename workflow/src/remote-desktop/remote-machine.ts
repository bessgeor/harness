import { dirname, join } from "node:path";
import { cpSync, mkdirSync } from "node:fs";
import { userInfo, hostname } from "node:os";
import { fileURLToPath } from "node:url";
import { candidateBuildArguments } from "../steps/candidate-build.js";
import { CpuPool } from "../host/cpu-pool.js";
import { defaultLaneSettings, DesktopLane } from "../host/desktop-lane.js";
import { ProcessHostRunner, type HostRunner } from "../host/host-runner.js";
import { processMemoryGate } from "../host/memory-gate.js";
import { createScratchFolder } from "../host/scratch-folder.js";
import { SetupError } from "../host/setup-error.js";
import { LanePool } from "../lanes/lane-pool.js";
import type { RunOptions } from "../options/run-options.js";
import type { WorkflowPaths } from "../paths.js";
import { readEnvironmentFingerprint } from "../steps/capture-step.js";
import { committedOverlay } from "./remote-request.js";

const firstText = fileURLToPath(new URL("./first-text.ps1", import.meta.url));

/** The options of a capture that a remote machine is told; the others only matter to a thread. */
export type CaptureOptions = Pick<
  RunOptions,
  "caseFile" | "settingsOverlay" | "threshold" | "canonicalCache"
>;

export const captureOptions = (given: CaptureOptions) => given as RunOptions;

/** Whether a part of a run's folder goes with it: the apps and fixtures only the run itself needs. */
export function isTaken(path: string): boolean {
  const parts = path.split(/[\\/]/);
  if (parts[0] === "fixtures") return false;
  // What a counting app noted of its methods lies beside it.
  const notes = ["apps", "candidate", "reach"];
  return parts[0] !== "apps" || notes.every((name, at) => parts.length <= at || parts[at] === name);
}

/** This machine as a remote one: one desktop that nothing else uses, and the project checked out. */
export class RemoteMachine {
  readonly host: HostRunner;

  constructor(
    readonly paths: WorkflowPaths,
    readonly log: (line: string) => void,
  ) {
    const lock = join(paths.workflowFolder, "desktop-lane.lock");
    mkdirSync(dirname(lock), { recursive: true });
    const lane = new DesktopLane(defaultLaneSettings("desktop", lock, log));
    const lanes = new LanePool([{ name: "desktop", lock: lane, remote: null }], 1000, {
      host: hostname(),
      user: userInfo().username,
    });
    const memory = processMemoryGate({ minFreeMegabytes: 0 }, log);
    this.host = new ProcessHostRunner(
      paths.repositoryRoot,
      lanes,
      new CpuPool(1, memory),
      (text) => void process.stdout.write(text),
    );
  }

  async buildTools(): Promise<void> {
    const project = join(this.paths.harnessRoot, "parity", "src", "Parity.Capture");
    await this.done("build the capture runner", "dotnet", [
      ...["build", join(project, "Parity.Capture.csproj"), "-c", "Release"],
      ...["--nologo", "-v", "quiet"],
    ]);
  }

  /** Has the machine draw its first rotated text now, since that one looks different from all after it. */
  async drawFirstText(): Promise<void> {
    await this.done("draw the first text", "powershell", [
      ...["-NoProfile", "-ExecutionPolicy", "Bypass"],
      ...["-File", firstText],
    ]);
  }

  /** Builds the project's app into its candidate folder. */
  async buildApp(): Promise<void> {
    await this.done("build the app", process.execPath, candidateBuildArguments(this.paths));
  }

  /** The project's committed settings overlay, where the capture runner takes one from. */
  overlay(): string {
    const { repositoryRoot } = this.paths;
    const folder = join(repositoryRoot, "out", "remote-desktop", "overlay");
    cpSync(join(repositoryRoot, committedOverlay), folder, { recursive: true });
    return folder;
  }

  environment(label: string): Promise<string> {
    return readEnvironmentFingerprint(this.paths, this.host, createScratchFolder, label);
  }

  private async done(label: string, command: string, args: readonly string[]): Promise<void> {
    const status = await this.host.run({ resource: "cpu", label, command, args });
    if (status !== 0) throw new SetupError(`${label}: it ended with ${status}.`);
  }
}
