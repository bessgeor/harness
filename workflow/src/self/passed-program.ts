import type { BranchGit } from "../git/branch-git.js";
import { SetupError } from "../host/setup-error.js";
import { isExpected } from "../publication/merge-once-passed.js";
import type { GateState, PullRequestHost } from "../publication/pull-request-host.js";

/** Why the newest commit of the default branch is not run yet. */
export type HeldProgram = {
  readonly commit: string;
  readonly reason: string;
  readonly state: Exclude<GateState, "passed"> | "unknown";
};

export type OfferedProgram = {
  /** The commit that may run here: the newest one, or the newest that CI's `gate` passed on. */
  readonly commit: string;
  readonly held: HeldProgram | null;
};

/** How many commits of the default branch are asked for before the program here is kept. */
const maximumLooks = 10;

const whys = {
  pending: "its CI has not ended",
  failed: "its CI did not pass",
} as const;

/**
 * What of the default branch, whose newest commit is `newest`, the checkout may run. A commit whose
 * program is newer than the one here must have passed CI's `gate`. While the newest has not, it is
 * the newest before it that has, or else the one the checkout already holds: so whoever asks can
 * always go on. A failure to read CI is an answer, never an error.
 */
export function offeredProgram(
  git: BranchGit,
  host: Pick<PullRequestHost, "gate">,
  bringsProgram: (commit: string) => boolean,
  newest: string,
): OfferedProgram {
  if (!bringsProgram(newest)) return { commit: newest, held: null };
  const range = ["--first-parent", `--max-count=${maximumLooks}`, newest, "^HEAD"];
  const commits = git(["rev-list", ...range]).split("\n").filter((line) => line.length > 0);
  let held: HeldProgram | null = null;
  try {
    for (const commit of commits) {
      const state = host.gate(commit);
      if (state === "passed") return { commit, held };
      held ??= { commit: newest, state, reason: notRun(newest, whys[state]) };
    }
  } catch (error) {
    if (!isExpected(error)) throw error;
    const reason = notRun(newest, `its CI cannot be read (${error.message})`);
    held ??= { commit: newest, state: "unknown", reason };
  }
  return { commit: git(["merge-base", "HEAD", newest]).trim(), held };
}

/**
 * Why the loop should end its process between two threads for a newer program, or null. One that
 * CI has not passed on is only named in the log.
 */
export function newerProgram(
  git: BranchGit,
  host: PullRequestHost,
  bringsProgram: (commit: string) => boolean,
  log: (line: string) => void,
): string | null {
  const { branch, commit, held } = fetchProgram(git, host, bringsProgram);
  if (held !== null) log(`Before the next thread: ${held.reason}.`);
  return bringsProgram(commit) ? `${branch} holds a newer program` : null;
}

const notRun = (commit: string, why: string) =>
  `the newer program ${commit.slice(0, 12)} is not taken in yet: ${why}`;

/** Fetches the default branch, and what of it the checkout may run. */
export function fetchProgram(
  git: BranchGit,
  host: PullRequestHost,
  bringsProgram: (commit: string) => boolean,
): OfferedProgram & { readonly branch: string } {
  const branch = host.defaultBranch();
  const newest = host.fetch(branch);
  if (newest === null) throw new SetupError(`The remote repository has no branch ${branch}.`);
  return { branch, ...offeredProgram(git, host, bringsProgram, newest) };
}
