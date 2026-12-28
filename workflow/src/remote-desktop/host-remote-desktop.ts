import { delay } from "../host/desktop-lane.js";
import { createScratchFolder } from "../host/scratch-folder.js";
import { processBranchGit } from "../git/branch-git.js";
import { remoteDesktopSlots } from "../options/machine-limits.js";
import type { WorkflowPaths } from "../paths.js";
import { GitHubRuns, processAsyncGh } from "./github-runs.js";
import { RemoteDesktop } from "./remote-desktop.js";

/** GitHub's machines as this one asks for them: with its git, its GitHub CLI and its places. */
export function gitHubDesktop(
  paths: WorkflowPaths,
  atOnce: number,
  now: () => Date,
  log: (line: string) => void,
): RemoteDesktop {
  const git = processBranchGit(paths.repositoryRoot);
  const gh = processAsyncGh(paths.repositoryRoot);
  return new RemoteDesktop({
    paths,
    runs: new GitHubRuns({ git, gh, createScratchFolder, delay, now, log }),
    harnessGit: processBranchGit(paths.harnessRoot),
    slots: remoteDesktopSlots(process.env),
    atOnce,
    createScratchFolder,
    now,
    log,
  });
}
