import { deepStrictEqual, equal, match, rejects } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { processBranchGit } from "../src/git/branch-git.js";
import { createScratchFolder } from "../src/host/scratch-folder.js";
import { SetupError } from "../src/host/setup-error.js";
import type { RunOptions } from "../src/options/run-options.js";
import { workflowPaths } from "../src/paths.js";
import { GitHubRuns, RemoteFailure, repositoryOf } from "../src/remote-desktop/github-runs.js";
import { Originals, shareOf } from "../src/remote-desktop/originals.js";
import { RemoteDesktop, remotelyOrHere } from "../src/remote-desktop/remote-desktop.js";
import {
  committedOverlay,
  machineOf,
  RemoteRequestSchema,
  requestFile,
  type RemoteAnswer,
  type RemoteRequest,
} from "../src/remote-desktop/remote-request.js";
import { RoundDesktop } from "../src/remote-desktop/round-desktop.js";
import { isTaken } from "../src/remote-desktop/remote-machine.js";
import { recordCandidateSha256 } from "../src/diagnosis/candidate-source.js";
import { overlayDifference } from "../src/remote-desktop/same-settings.js";
import { repository, scratch } from "./diagnosis-fixtures.js";
import { environmentOf } from "./widening-fixtures.js";

const environment = environmentOf("a");
const started = Date.parse("2026-10-01T12:00:00Z");
const address = "https://github.com/someone/app.git";

function git(root: string, ...args: string[]): string {
  return execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
}

const passed: RemoteAnswer["result"] = {
  kind: "tests",
  outcome: { passed: true, tests: 2, names: ["A.B"] },
};

const app = "b".repeat(64);
const captured = (statuses: readonly (0 | 1 | 2)[]): RemoteAnswer["result"] => ({
  kind: "capture",
  app,
  runs: statuses.map((status, index) => ({ status, run: `20261001-${index + 1}` })),
});

type Script = {
  /** What the `n`-th run answers, from 1. */
  readonly result?: (request: RemoteRequest, n: number) => RemoteAnswer["result"];
  readonly conclusion?: (n: number) => string;
  /** Stops the work while it waits. */
  readonly stops?: boolean;
  readonly id?: string;
  /** GitHub starts the run, and its answer is lost. */
  readonly losesStart?: boolean;
  /** So many downloads break off. */
  readonly brokenDownloads?: number;
};

/**
 * A project whose commits lie on a remote repository, and a GitHub that reads the pushed commit
 * there and uploads an answer.
 */
function project(script: Script = {}) {
  const root = repository();
  const files = {
    ".github/workflows/desktop.yml": "on: workflow_dispatch\n",
    "parity/cases/some.json": '{"cases":[]}\n',
    [`${committedOverlay}/settings/default.xml`]: "<a><book>X</book></a>",
  };
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "published");
  const remote = scratch();
  git(remote, "init", "-q", "--bare");
  git(root, "remote", "add", "origin", remote);
  git(root, "push", "-q", "origin", "HEAD:refs/heads/main");
  git(root, "fetch", "-q", "origin");
  const published = git(root, "rev-parse", "HEAD");
  for (const text of ["one", "two"]) {
    writeFileSync(join(root, "Core", "New.cs"), `// ${text}\n`);
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", `private words ${text}`);
  }
  const commit = git(root, "rev-parse", "HEAD");
  const calls: string[] = [];
  const lines: string[] = [];
  const pushed: { readonly commit: string; readonly request: RemoteRequest }[] = [];
  let slots = 0;
  let downloads = 0;
  const gh = async (args: readonly string[]) => {
    calls.push(args.join(" "));
    if (args.includes(".default_branch")) return "main\n";
    if (args.some((item) => item.endsWith("/dispatches"))) {
      const branch = args.find((item) => item.startsWith("ref="))!.slice("ref=".length);
      const at = git(remote, "rev-parse", `refs/heads/${branch}`);
      const text = git(remote, "show", `${at}:${requestFile}`);
      pushed.push({ commit: at, request: RemoteRequestSchema.parse(JSON.parse(text)) });
      if (script.losesStart === true) throw new Error("connection reset");
      return JSON.stringify({ workflow_run_id: pushed.length });
    }
    if (args[0] === "run") {
      const { request } = pushed.at(-1)!;
      const folder = args[args.indexOf("--dir") + 1]!;
      if (++downloads <= (script.brokenDownloads ?? 0)) {
        mkdirSync(folder, { recursive: true });
        writeFileSync(join(folder, "half"), "");
        throw new Error("connection reset");
      }
      const result = script.result?.(request, pushed.length) ?? passed;
      mkdirSync(folder, { recursive: true });
      const answer = { id: script.id ?? request.id, environment, result };
      writeFileSync(join(folder, "answer.json"), JSON.stringify(answer));
      if (result.kind === "capture") {
        for (const { run: name } of result.runs) {
          const run = join(folder, "runs", name);
          mkdirSync(run, { recursive: true });
          for (const file of ["summary", "results", "coverage"])
            writeFileSync(join(run, `${file}.json`), "{}");
        }
      }
      return "";
    }
    if (args.some((item) => item.includes("/runs?branch=loop-desktop%2F")))
      return JSON.stringify({ workflow_runs: [{ id: 7 }] });
    const conclusion = script.conclusion?.(pushed.length) ?? "success";
    return JSON.stringify({ status: "completed", conclusion, html_url: "run-page" });
  };
  const projectGit = processBranchGit(root);
  const runs = new GitHubRuns({
    // The remote lies on this disk, and its address says GitHub.
    git: (args, options) =>
      args.join(" ") === "remote get-url origin" ? address : projectGit(args, options),
    gh,
    createScratchFolder,
    delay: async () => {
      if (script.stops === true) throw new Error("stopped");
    },
    now: () => new Date(started),
    log: (line) => lines.push(line),
  });
  const desktop = new RemoteDesktop({
    paths: workflowPaths(root, root),
    runs,
    harnessGit: projectGit,
    slots: {
      acquire: async () => {
        slots++;
        return () => slots--;
      },
    },
    atOnce: 1,
    createScratchFolder,
    now: () => new Date(started),
    log: (line) => lines.push(line),
  });
  const branches = () => git(remote, "for-each-ref", "--format=%(refname:short)");
  return { root, remote, published, commit, calls, lines, pushed, desktop, branches, busy: () => slots };
}

const tests = { label: "window tests", source: "", project: "tests/W.csproj", desktop: true, folder: "" };

const options = (root: string): RunOptions =>
  ({
    caseFile: join(root, "parity", "cases", "some.json"),
    settingsOverlay: null,
    threshold: null,
    canonicalCache: "cache",
  }) as RunOptions;

test("a request goes out as one commit on what GitHub has, and leaves nothing behind", async () => {
  const run = project();
  deepStrictEqual(await run.desktop.test(tests, run.commit), passed.kind === "tests" && passed.outcome);
  const [{ commit, request }] = run.pushed as [(typeof run.pushed)[number]];
  equal(git(run.remote, "rev-parse", `${commit}^`), run.published);
  equal(git(run.remote, "show", `${commit}:Core/New.cs`), "// two");
  match(git(run.remote, "log", "-1", "--format=%an %ae %s", commit), /^harness harness@localhost Desktop work/);
  deepStrictEqual(request.work, { kind: "tests", project: "tests/W.csproj", filter: null });
  equal(run.branches(), "main");
  equal(run.busy(), 0);
  equal(git(run.root, "status", "--porcelain"), "");
});

test("a capture's run is brought here with the environment that took it", async () => {
  const run = project({ result: () => captured([1]) });
  const request = {
    label: "goal-1 character",
    cases: ["build-a"],
    captures: null,
    candidateExecutable: "",
    options: options(run.root),
  };
  const { status, runFolder } = await run.desktop.capture(request, run.commit);
  equal(status, 1);
  equal(runFolder, join(run.root, "out", "runs", "20261001-1"));
  equal(machineOf(runFolder), environment);
  deepStrictEqual(readdirSync(dirname(runFolder)), ["20261001-1"]);
  const { work } = run.pushed[0]!.request;
  deepStrictEqual(work, {
    kind: "capture",
    cases: ["build-a"],
    captures: null,
    caseFile: "parity/cases/some.json",
    hasOverlay: false,
    threshold: null,
    isOriginalStored: true,
    app: { kind: "built" },
    hasTrees: false,
    isSplit: false,
  });
  // The same run a second time would replace evidence.
  await rejects(run.desktop.capture(request, run.commit), /exists already/);
  const outside = { ...request, options: { ...request.options, caseFile: "/elsewhere/cases.json" } };
  await rejects(run.desktop.capture(outside, run.commit), RemoteFailure);
});

/** A round on a project whose commit GitHub has, with a clock and a desktop that a person uses. */
function round(script: Script = {}) {
  const run = project(script);
  git(run.root, "push", "-q", "origin", "HEAD:refs/heads/main");
  git(run.root, "fetch", "-q", "origin");
  const paths = workflowPaths(run.root, run.root);
  mkdirSync(paths.candidateApp, { recursive: true });
  recordCandidateSha256(paths, app);
  const state = { free: false, now: started };
  const desktop = new RoundDesktop({
    paths,
    desktop: run.desktop,
    isFree: async () => state.free,
    git: processBranchGit(run.root),
    now: () => new Date(state.now),
    log: (line) => run.lines.push(line),
  });
  const overlay = join(run.root, committedOverlay);
  const request = {
    label: "capture 2 cases from build-a",
    cases: ["build-a", "build-b"],
    captures: null,
    options: { ...options(run.root), settingsOverlay: overlay },
    countedLibrary: "Model.dll",
    hasTrees: true,
    isSplit: true,
  };
  return { ...run, paths, state, desktop, request };
}

test("a round's cases go out together while the desktop is taken, and each comes back as a run of its own", async () => {
  const run = round({ result: () => captured([0, 1]) });
  run.state.free = true;
  equal(await run.desktop.capture(run.request), null);
  deepStrictEqual([run.pushed.length, run.desktop.environment()], [0, null]);
  run.state.free = false;
  const taken = await run.desktop.capture(run.request);
  const runs = join(run.root, "out", "runs");
  deepStrictEqual(taken?.runs, [
    { status: 0, runFolder: join(runs, "20261001-1") },
    { status: 1, runFolder: join(runs, "20261001-2") },
  ]);
  for (const { runFolder } of taken!.runs) equal(machineOf(runFolder), environment);
  equal(run.desktop.environment(), environment);
  const { work } = run.pushed[0]!.request;
  deepStrictEqual(work.kind === "capture" && [work.app, work.hasTrees, work.isSplit], [
    { kind: "counting", library: "Model.dll" },
    true,
    true,
  ]);
});

test("a round stays here for a while when no remote machine answers, and for good when one made another copy", async () => {
  const silent = round({ conclusion: () => "failure" });
  equal(await silent.desktop.capture(silent.request), null);
  equal(await silent.desktop.capture(silent.request), null);
  equal(silent.pushed.length, 2);
  silent.state.now += 61 * 60_000;
  equal(await silent.desktop.capture(silent.request), null);
  equal(silent.pushed.length, 4);

  const short = round({ result: () => captured([0]) });
  equal(await short.desktop.capture(short.request), null);
  match(short.lines.join("\n"), /1 runs came for 2/);
  deepStrictEqual(readdirSync(join(short.root, "out", "runs")), []);

  const other = round({ result: () => captured([0, 0]) });
  recordCandidateSha256(other.paths, "c".repeat(64));
  equal(await other.desktop.capture(other.request), null);
  match(other.lines.at(-1)!, /made another copy of the original/);
  equal(other.desktop.environment(), null);
  other.state.now += 24 * 60 * 60_000;
  equal(await other.desktop.capture(other.request), null);
  equal(other.pushed.length, 1);
});

test("a round with characters that no commit has stays here, and says so once", async () => {
  const run = round({ result: () => captured([0, 0]) });
  mkdirSync(join(run.root, "parity", "fixtures", "characters"), { recursive: true });
  writeFileSync(join(run.root, "parity", "fixtures", "characters", "new.chum"), "new");
  equal(await run.desktop.capture(run.request), null);
  equal(await run.desktop.capture(run.request), null);
  equal(run.lines.filter((line) => line.includes("have edits here")).length, 1);
  equal(run.pushed.length, 0);
});

test("a run leaves its apps and fixtures behind, but not what the counting app noted", () => {
  const taken = ["", "results.json", "captures/a/candidate/x.png", "apps", "apps/candidate", "apps\\candidate\\reach\\1-2.txt"];
  const left = ["fixtures", "fixtures/a.chum", "apps/canonical", "apps/candidate/App.exe", "apps/candidate/data/reach"];
  deepStrictEqual(taken.filter((path) => !isTaken(path)), []);
  deepStrictEqual(left.filter(isTaken), []);
});

test("a run that fails, answers another request or is stopped brings no result", async () => {
  const failing = project({ conclusion: () => "failure" });
  await rejects(failing.desktop.test(tests, failing.commit), /run-page ended as failure/);
  equal(failing.calls.some((call) => call.startsWith("run download")), false);
  const other = project({ id: "20260101000000-ffffffff" });
  await rejects(other.desktop.test(tests, other.commit), /of another request/);
  const stopped = project({ stops: true });
  await rejects(stopped.desktop.test(tests, stopped.commit), SetupError);
  equal(stopped.calls.filter((call) => call.endsWith("/runs/1/cancel")).length, 1);
  for (const run of [failing, other, stopped]) deepStrictEqual([run.branches(), run.busy()], ["main", 0]);
});

test("a lost answer of GitHub leaves no run behind, and a broken download is repeated", async () => {
  const lost = project({ losesStart: true });
  await rejects(lost.desktop.test(tests, lost.commit), /the start failed: connection reset/);
  equal(lost.calls.filter((call) => call.endsWith("/runs/7/cancel")).length, 1);
  equal(lost.branches(), "main");
  const broken = project({ brokenDownloads: 2 });
  await broken.desktop.test(tests, broken.commit);
  equal(broken.pushed.length, 1);
  const never = project({ brokenDownloads: 9 });
  await rejects(never.desktop.test(tests, never.commit), /the download failed/);
});

test("a remote run without an answer is started once more, and then this machine does the work", async () => {
  const lines: string[] = [];
  const once = project({ conclusion: (n) => (n === 1 ? "failure" : "success") });
  const here = async () => "here" as const;
  const again = await remotelyOrHere<unknown>(
    "window tests",
    () => once.desktop.test(tests, once.commit),
    here,
    (line) => lines.push(line),
  );
  deepStrictEqual(again, passed.kind === "tests" && passed.outcome);
  equal(lines.length, 1);
  const never = project({ conclusion: () => "cancelled" });
  const work = () => never.desktop.test(tests, never.commit);
  equal(await remotelyOrHere<unknown>("window tests", work, here, () => {}), "here");
  equal(never.pushed.length, 2);
  const broken = () => Promise.reject(new SetupError("stopped"));
  await rejects(remotelyOrHere("window tests", broken, here, () => {}), SetupError);
});

test("nothing goes to a remote machine that would work otherwise than this one", () => {
  const { desktop, root, commit, published } = project();
  const overlay = scratch();
  mkdirSync(join(overlay, "settings"));
  const settings = join(overlay, "settings", "default.xml");
  writeFileSync(settings, Buffer.from("\ufeff<a>\r\n  <book>X</book>\r\n</a>", "utf16le"));
  const blocker = (at = commit) => desktop.blocker(at, { settingsOverlay: overlay });
  match(blocker()!, /does not have the harness's commit/);
  git(root, "reset", "-q", "--hard", published);
  equal(blocker(), null);
  writeFileSync(settings, "<a><book>Y</book></a>");
  match(blocker()!, /says otherwise/);
  match(desktop.blocker(commit, { settingsOverlay: null })!, /no settings overlay/);
  mkdirSync(join(root, "workflow", "src"), { recursive: true });
  // A file that git writes with CRLF is not an edit once its time changed.
  writeFileSync(join(root, "parity", ".gitattributes"), "*.cs text eol=crlf\n");
  writeFileSync(join(root, "parity", "Tool.cs"), "// a\r\n");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "tool");
  git(root, "push", "-q", "origin", "HEAD:refs/heads/main");
  utimesSync(join(root, "parity", "Tool.cs"), 1, 1);
  writeFileSync(settings, "<a><book>X</book></a>");
  equal(blocker(), null);
  writeFileSync(join(root, "parity", "cases", "some.json"), "edited");
  match(blocker()!, /edits here/);
  match(blocker(git(root, "rev-parse", "HEAD~2"))!, /no workflow/);
});

test("the settings that count are the elements, not how they are laid out", () => {
  const [left, right] = [scratch(), scratch()];
  writeFileSync(join(left, "a.xml"), "<s><b>1</b><b>2</b></s>");
  writeFileSync(join(right, "a.xml"), "<?xml version='1.0'?>\n<s>\n <b>2</b>\n <b>1</b>\n</s>\n");
  equal(overlayDifference(left, right), null);
  const swapped = ["<s><a><c>1</c></a><b><c>2</c></b></s>", "<s><a><c>2</c></a><b><c>1</c></b></s>"];
  writeFileSync(join(left, "a.xml"), swapped[0]!);
  writeFileSync(join(right, "a.xml"), swapped[1]!);
  match(overlayDifference(left, right)!, /says otherwise/);
  writeFileSync(join(right, "b.xml"), "<s/>");
  match(overlayDifference(left, right)!, /other files/);
  equal(overlayDifference(null, join(left, "none")), null);
  match(overlayDifference(left, join(left, "none"))!, /commits no/);
});

test("a repository is read from both kinds of address", () => {
  equal(repositoryOf(address), "someone/app");
  equal(repositoryOf("git@github.com:someone/app.name.git\n"), "someone/app.name");
});

test("originals are stored only for cases whose takes were alike, and old ones of another environment go", () => {
  const cache = scratch();
  const entry = (folder: string, name: string, of: string) => {
    mkdirSync(join(folder, name));
    const document = { key: name, keyLines: ["format:6", `case:${of}`] };
    writeFileSync(join(folder, name, "entry.json"), JSON.stringify(document));
  };
  entry(cache, "e1", "build-a");
  entry(cache, "e2", "build-b");
  const now = new Date(started);
  const part = new Originals(join(scratch(), "part"));
  deepStrictEqual(part.take(cache, new Map([["build-a", "key-a"]]), now), ["build-a"]);
  part.save(new Set(["key-a"]), now);
  deepStrictEqual([part.has("key-a"), part.has("key-b")], [true, false]);

  const stored = join(scratch(), "stored");
  const all = new Originals(stored);
  all.merge(new Originals(part.folder));
  all.save(new Set(), now);
  equal(new Originals(stored).has("key-a"), true);
  const later = new Originals(stored);
  later.save(new Set(["key-a"]), new Date(started + 30 * 24 * 3_600_000));
  equal(later.has("key-a"), true);
  // Its days count from when it was last asked for, not from when it was taken.
  later.save(new Set(["key-c"]), new Date(started + 31 * 24 * 3_600_000));
  equal(later.has("key-a"), true);
  later.save(new Set(["key-c"]), new Date(started + 60 * 24 * 3_600_000));
  equal(later.has("key-a"), false);
  deepStrictEqual(readdirSync(stored), ["stored.json"]);

  writeFileSync(join(stored, "stored.json"), '{"stored":{"key-a":{"entry":"e1"}}}');
  equal(new Originals(stored).has("key-a"), false);

  const parts = [0, 1, 2].map((machine) => shareOf([1, 2, 3, 4, 5], machine, 3));
  deepStrictEqual(parts, [[1, 4], [2, 5], [3]]);
});
