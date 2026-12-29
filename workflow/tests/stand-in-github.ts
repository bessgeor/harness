// Stands in for the GitHub CLI: the repositories are the bare ones in a folder of this machine, their
// pull requests lie in files beside them, and their CI really runs the repository's own tests on the
// commit it is asked of. Like a protected branch, it merges nothing that the gate did not pass on.
import childProcess, { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { basename, dirname, join } from "node:path";

export type StoredPull = {
  readonly number: number;
  readonly url: string;
  readonly state: "OPEN" | "MERGED" | "CLOSED";
  readonly branch: string;
  readonly base: string;
  readonly title: string;
  readonly body: string;
  /** The head when it was merged, whose branch may be gone or have moved since. */
  readonly headCommit?: string;
};
type Stored = {
  readonly pulls: StoredPull[];
  readonly gates: Record<string, "success" | "failure">;
  readonly calls: string[];
};

const nameOf = (origin: string) => basename(origin, ".git");
const storedBeside = (origin: string) => join(dirname(origin), `${nameOf(origin)}.json`);

/** The repository in `folder` that a call of `gh` is about. */
function askedOf(folder: string, args: readonly string[]): string {
  // `gh repo view` names it by the folder of its origin, which on Windows has \ between its parts.
  if (args[0] === "repo") return join(folder, basename(args[2]!));
  const named = args.includes("--repo") ? args[args.indexOf("--repo") + 1]! : args.join(" ");
  const name = /\bsomeone\/([\w-]+)/.exec(named)![1]!;
  return join(folder, `${name}.git`);
}

export type StandIn = {
  /** Where the bare repositories lie. */
  readonly folder: string;
  /** Whether a person merges each open proposal of the loop before anybody lists it again. */
  readonly isPersonMerging: boolean;
};

/** What the stand-in holds of the repository in `origin`. */
export function standInState(origin: string): Stored {
  const path = storedBeside(origin);
  if (!existsSync(path)) return { pulls: [], gates: {}, calls: [] };
  return JSON.parse(readFileSync(path, "utf8")) as Stored;
}

const identity = {
  GIT_AUTHOR_NAME: "GitHub",
  GIT_AUTHOR_EMAIL: "github@example.invalid",
  GIT_COMMITTER_NAME: "GitHub",
  GIT_COMMITTER_EMAIL: "github@example.invalid",
};

/** Answers one call of `gh` as GitHub would. */
export function standInGh(standIn: StandIn, args: readonly string[], input = ""): string {
  const origin = askedOf(standIn.folder, args);
  const repository = `someone/${nameOf(origin)}`;
  const run = execFileSync;
  const env = { ...process.env, ...identity };
  const git = (...given: string[]) =>
    run("git", ["-C", origin, ...given], { encoding: "utf8", env }).trim();
  const stored = standInState(origin);
  const save = () => writeFileSync(storedBeside(origin), JSON.stringify(stored, null, 2));
  stored.calls.push(args.slice(0, 2).join(" "));
  save();
  const option = (name: string) => args[args.indexOf(name) + 1]!;
  const shown = (pull: StoredPull) => {
    const headCommit = pull.headCommit ?? git("rev-parse", `refs/heads/${pull.branch}`);
    return {
      number: pull.number,
      url: pull.url,
      state: pull.state,
      headRefName: pull.branch,
      headRefOid: headCommit,
      baseRefName: pull.base,
      body: pull.body,
      mergeable: "MERGEABLE",
      isCrossRepository: false,
    };
  };
  const at = (named: string) => {
    const index = stored.pulls.findIndex((pull) => named === String(pull.number) || named === pull.url);
    if (index < 0) throw new Error(`no pull request ${named}`);
    return index;
  };
  const gate = (commit: string): "success" | "failure" => {
    const known = stored.gates[commit];
    if (known !== undefined) return known;
    const folder = join(dirname(origin), `ci-${commit.slice(0, 8)}`);
    git("worktree", "add", "--quiet", "--detach", folder, commit);
    try {
      const own = { ...process.env };
      delete own["NODE_TEST_CONTEXT"];
      run(process.execPath, ["--test"], { cwd: folder, env: own, stdio: "ignore" });
      stored.gates[commit] = "success";
    } catch {
      stored.gates[commit] = "failure";
    } finally {
      rmSync(folder, { recursive: true, force: true });
      git("worktree", "prune");
    }
    save();
    return stored.gates[commit]!;
  };

  const merge = (number: number) => {
    const index = at(String(number));
    const pull = stored.pulls[index]!;
    const headCommit = git("rev-parse", `refs/heads/${pull.branch}`);
    if (stored.gates[headCommit] !== "success") throw new Error("the gate did not pass");
    const base = git("rev-parse", `refs/heads/${pull.base}`);
    const tree = git("merge-tree", "--write-tree", base, headCommit).split("\n")[0]!;
    const message = `Merge pull request #${pull.number} from ${pull.branch}`;
    const merge = git("commit-tree", tree, "-p", base, "-p", headCommit, "-m", message);
    git("update-ref", `refs/heads/${pull.base}`, merge, base);
    stored.pulls[index] = { ...pull, state: "MERGED", headCommit };
    save();
  };

  const command = args.slice(0, 2).join(" ");
  if (command === "repo view") {
    const name = git("symbolic-ref", "--short", "HEAD");
    return JSON.stringify({ nameWithOwner: repository, defaultBranchRef: { name } });
  }
  if (command === "pr list" && standIn.isPersonMerging)
    for (const pull of stored.pulls)
      if (pull.state === "OPEN" && pull.branch.startsWith("loop-proposal/")) {
        gate(git("rev-parse", `refs/heads/${pull.branch}`));
        merge(pull.number);
      }
  if (command === "pr list") return JSON.stringify(stored.pulls.map(shown).reverse());
  if (command === "pr view") {
    if (option("--json") === "reviews,comments") return '{"reviews":[],"comments":[]}';
    return JSON.stringify(shown(stored.pulls[at(args[2]!)]!));
  }
  if (command === "pr create") {
    const number = stored.pulls.length + 1;
    const url = `https://github.example/${repository}/pull/${number}`;
    const [branch, base, title] = [option("--head"), option("--base"), option("--title")];
    git("rev-parse", "--verify", `refs/heads/${branch}`);
    stored.pulls.push({ number, url, state: "OPEN", branch, base, title, body: input });
    save();
    return `${url}\n`;
  }
  if (command === "pr merge") {
    const pull = stored.pulls[at(args[2]!)]!;
    if (option("--match-head-commit") !== git("rev-parse", `refs/heads/${pull.branch}`))
      throw new Error("the head changed");
    merge(pull.number);
    return "";
  }
  const checked = /^repos\/[^/]+\/[^/]+\/commits\/([0-9a-f]{40})\/check-runs\?/.exec(args[1] ?? "");
  if (args[0] === "api" && checked !== null) {
    const app = { slug: "github-actions" };
    const conclusion = gate(checked[1]!);
    const run = { id: 1, name: "gate", status: "completed", conclusion, app };
    return JSON.stringify({ check_runs: [run] });
  }
  throw new Error(`the stand-in for gh knows no ${args.join(" ")}`);
}

/** From here on, `gh` in this process is the stand-in; every other program runs as before. */
export function standInForGitHub(standIn: StandIn): void {
  const run = childProcess.execFileSync;
  const patched = (file: string, args: readonly string[], options?: { readonly input?: string }) =>
    file === "gh"
      ? standInGh(standIn, args, options?.input)
      : run(file, args as string[], options as object);
  childProcess.execFileSync = patched as typeof run;
  syncBuiltinESMExports();
}
