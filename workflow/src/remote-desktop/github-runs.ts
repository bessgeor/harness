// Desktop work on one machine of GitHub: a commit that holds the request is pushed, the project's
// workflow is started on it, and what it uploads is fetched.
import { execFile } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { childEnvironment } from "../agents/child-environment.js";
import { claudeApiKeyVariable } from "../agents/claude-api-adapter.js";
import { GitCommandError, type BranchGit } from "../git/branch-git.js";
import type { ScratchFolder } from "../host/scratch-folder.js";
import { SetupError } from "../host/setup-error.js";
import { unattendedGit } from "../publication/pull-request-host.js";
import {
  answerArtifact,
  requestBranch,
  requestFile,
  type RemoteRequest,
} from "./remote-request.js";

/** The project's workflow that does the work of a request. */
export const desktopWorkflow = "desktop.yml";
const workflowPath = `.github/workflows/${desktopWorkflow}`;

/** A remote run that brought no answer: it says nothing about the work it was asked for. */
export class RemoteFailure extends Error {}

/** Runs the GitHub CLI without holding up this process, and returns what it prints. */
export type AsyncGh = (args: readonly string[], timeoutMilliseconds?: number) => Promise<string>;

export function processAsyncGh(folder: string): AsyncGh {
  const run = promisify(execFile);
  return async (args, timeout = 120_000) => {
    const { stdout } = await run("gh", [...args], {
      cwd: folder,
      encoding: "utf8",
      windowsHide: true,
      timeout,
      maxBuffer: 16 * 1024 * 1024,
      env: childEnvironment(process.env, [claudeApiKeyVariable], { GH_PROMPT_DISABLED: "1" }),
    });
    return stdout;
  };
}

export type GitHubRunsDependencies = {
  /** The project's git, whose remote `origin` is its repository on GitHub. */
  readonly git: BranchGit;
  readonly gh: AsyncGh;
  readonly createScratchFolder: (prefix: string, parent?: string) => ScratchFolder;
  /** Waits, or rejects once the signal aborts. */
  readonly delay: (milliseconds: number, signal: AbortSignal | undefined) => Promise<void>;
  readonly now: () => Date;
  readonly log: (line: string) => void;
};

export type RemoteFiles = Readonly<Record<string, string | { readonly path: string }>>;

export type RemoteJob = {
  readonly request: RemoteRequest;
  /** The commit whose source is worked on. */
  readonly commit: string;
  /** The harness's commit that the machine works with. */
  readonly harness: string;
  /** Further files the commit needs, by their path in the project: their text, or a file here. */
  readonly files: RemoteFiles;
  /** Where the uploaded files go. */
  readonly folder: string;
  readonly signal?: AbortSignal;
};

const pollMilliseconds = 60_000;
/** Longer than the queue and the six hours GitHub gives a job should take. */
const limitMilliseconds = 8 * 60 * 60_000;
const downloadMilliseconds = 30 * 60_000;
/** Answers that may be missed one after another, as in a short loss of the network. */
const toleratedMisses = 15;
/** What a run made in hours is not given up for one fault of the network. */
const downloadTries = 4;

/** The commit is nobody's work, and it is public. */
const author = Object.fromEntries(
  ["AUTHOR", "COMMITTER"].flatMap((role) => [
    [`GIT_${role}_NAME`, "harness"],
    [`GIT_${role}_EMAIL`, "harness@localhost"],
  ]),
);

const DispatchSchema = z.object({ workflow_run_id: z.number().int() });
const StartedSchema = z.object({ workflow_runs: z.array(z.object({ id: z.number().int() })) });
const RunSchema = z.object({
  status: z.string(),
  conclusion: z.string().nullable(),
  html_url: z.string(),
});

/** `owner/name` of the repository a remote's address names. */
export function repositoryOf(address: string): string {
  const name = /[:/]([^/:\s]+\/[^/\s]+?)(?:\.git)?\/?$/.exec(address.trim())?.[1];
  if (name === undefined) throw new RemoteFailure(`${address.trim()} names no GitHub repository.`);
  return name;
}

const reasonOf = (error: unknown) => {
  const { stderr, message } = error as { stderr?: string; message: string };
  return (stderr ?? "").trim() || message;
};

export class GitHubRuns {
  constructor(private readonly dependencies: GitHubRunsDependencies) {}

  /** Whether a commit of the project has the workflow. */
  hasWorkflow(commit: string): boolean {
    return this.dependencies.git(["ls-tree", "--name-only", commit, "--", workflowPath]) !== "";
  }

  /** Does the job on a machine of GitHub and leaves what it uploaded in the job's folder. */
  async run(job: RemoteJob): Promise<void> {
    const { log } = this.dependencies;
    const { id, label } = job.request;
    const branch = requestBranch(id);
    const repository = await this.failing("origin", async () =>
      repositoryOf(this.dependencies.git(["remote", "get-url", "origin"])),
    );
    let run: number | null = null;
    let isOver = false;
    try {
      await this.failing("the push", async () => this.push(job, repository, branch));
      run = await this.failing("the start", () => this.start(repository, branch, job.harness));
      log(`[${label}] on GitHub: https://github.com/${repository}/actions/runs/${run}`);
      const { conclusion, html_url: address } = await this.end(repository, run, job.signal);
      isOver = true;
      if (conclusion !== "success") throw new RemoteFailure(`${address} ended as ${conclusion}`);
      await this.failing("the download", () => this.download(repository, run!, job));
    } finally {
      if (!isOver) await this.quietly(() => this.stop(repository, branch, run));
      await this.quietly(async () => this.forget(branch));
    }
  }

  /** A fault of git, GitHub or the network says nothing about the work. */
  private async failing<T>(what: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof RemoteFailure) throw error;
      // The run was stopped; a failed git command is a setup error too.
      if (error instanceof SetupError && !(error instanceof GitCommandError)) throw error;
      throw new RemoteFailure(`${what} failed: ${reasonOf(error)}`);
    }
  }

  private async quietly(work: () => Promise<unknown>): Promise<void> {
    try {
      await work();
    } catch (error) {
      this.dependencies.log(`Cleaning up after a run on GitHub failed: ${reasonOf(error)}`);
    }
  }

  /**
   * Pushes one commit with the source of the job's commit and the request, on the newest commit that
   * GitHub's default branch has of it. The commits in between stay here.
   */
  private async push(job: RemoteJob, repository: string, branch: string): Promise<void> {
    const { git, gh, createScratchFolder } = this.dependencies;
    const main = (await gh(["api", `repos/${repository}`, "--jq", ".default_branch"])).trim();
    const base = git(["merge-base", job.commit, `refs/remotes/origin/${main}`]).trim();
    const scratch = createScratchFolder("remote-request-");
    try {
      const env = { GIT_INDEX_FILE: join(scratch.path, "index") };
      git(["read-tree", job.commit], { env });
      const files: RemoteFiles = {
        ...job.files,
        [requestFile]: JSON.stringify(job.request, null, 2),
      };
      for (const [path, file] of Object.entries(files)) {
        const blob =
          typeof file === "string"
            ? git(["hash-object", "-w", "--stdin"], { input: file }).trim()
            : git(["hash-object", "-w", "--no-filters", "--", file.path]).trim();
        git(["update-index", "--add", "--cacheinfo", `100644,${blob},${path}`], { env });
      }
      const tree = git(["write-tree"], { env }).trim();
      const message = `Desktop work: ${job.request.label}\n`;
      const commit = git(["commit-tree", tree, "-p", base, "-F", "-"], {
        input: message,
        env: author,
      }).trim();
      git(["push", "--quiet", "origin", `${commit}:refs/heads/${branch}`], { env: unattendedGit });
    } finally {
      scratch.remove();
    }
  }

  private async start(repository: string, branch: string, harness: string): Promise<number> {
    const answer = await this.dependencies.gh([
      "api",
      "-X",
      "POST",
      `repos/${repository}/actions/workflows/${desktopWorkflow}/dispatches`,
      "-f",
      `ref=${branch}`,
      "-f",
      `inputs[harness]=${harness}`,
      "-F",
      "return_run_details=true",
    ]);
    return DispatchSchema.parse(JSON.parse(answer)).workflow_run_id;
  }

  private async wait(signal: AbortSignal | undefined): Promise<void> {
    await this.dependencies.delay(pollMilliseconds, signal).catch(() => {
      throw new SetupError("The work on GitHub was stopped because the run was stopped.");
    });
  }

  private async end(repository: string, run: number, signal: AbortSignal | undefined) {
    const { gh, now } = this.dependencies;
    const deadline = now().getTime() + limitMilliseconds;
    for (let misses = 0; now().getTime() < deadline; ) {
      await this.wait(signal);
      try {
        const answer = await gh(["api", `repos/${repository}/actions/runs/${run}`]);
        const state = RunSchema.parse(JSON.parse(answer));
        if (state.status === "completed") return state;
        misses = 0;
      } catch (error) {
        misses++;
        if (misses > toleratedMisses)
          throw new RemoteFailure(`GitHub does not answer: ${reasonOf(error)}`);
      }
    }
    throw new RemoteFailure(`run ${run} did not end within ${limitMilliseconds / 3_600_000} hours`);
  }

  private async download(repository: string, run: number, job: RemoteJob): Promise<void> {
    const { folder, signal } = job;
    const args = ["run", "download", String(run), "--repo", repository];
    for (let attempt = 1; ; attempt++) {
      try {
        await this.dependencies.gh(
          [...args, "--name", answerArtifact, "--dir", folder],
          downloadMilliseconds,
        );
        break;
      } catch (error) {
        if (attempt === downloadTries) throw error;
        rmSync(folder, { recursive: true, force: true });
        await this.wait(signal);
      }
    }
    if (!existsSync(folder)) throw new RemoteFailure(`run ${run} uploaded nothing`);
  }

  /** Stops the run, or without its number each one of the branch: GitHub's answer may have been lost. */
  private async stop(repository: string, branch: string, run: number | null): Promise<void> {
    if (run !== null) return this.cancel(repository, run);
    const query = `actions/workflows/${desktopWorkflow}/runs?branch=${encodeURIComponent(branch)}`;
    const answer = await this.dependencies.gh(["api", `repos/${repository}/${query}`]);
    for (const { id } of StartedSchema.parse(JSON.parse(answer)).workflow_runs)
      await this.cancel(repository, id);
  }

  private async cancel(repository: string, run: number): Promise<void> {
    await this.dependencies.gh([
      "api",
      "-X",
      "POST",
      `repos/${repository}/actions/runs/${run}/cancel`,
    ]);
  }

  private forget(branch: string): void {
    this.dependencies.git(["push", "--quiet", "origin", "--delete", branch], {
      env: unattendedGit,
    });
  }
}
