import { deepEqual, equal, match, ok } from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { InMemoryStore } from "@langchain/langgraph";
import type { AgentJob } from "../src/agents/agent-job.js";
import { resolveAgentSettings } from "../src/agents/agent-settings.js";
import { readBlocks, type ProgramBlock } from "../src/blocks/block-lists.js";
import type { BlockPlace } from "../src/blocks/envelope.js";
import { runBlock } from "../src/blocks/run-block.js";
import { QuotaWaiter } from "../src/diagnosis/quota-waiter.js";
import { processOpenSpecCli } from "../src/fixes/fix-archiver.js";
import { Worktrees } from "../src/git/worktrees.js";
import { harnessRoot } from "../src/harness-root.js";
import { createScratchFolder } from "../src/host/scratch-folder.js";
import { gitHubHost, type GateState } from "../src/publication/pull-request-host.js";
import { repairBlock, type BlockRepairDependencies } from "../src/self/block-repair.js";
import { blockRepairsFolder, readRepairs, type LoopFailure } from "../src/self/failure.js";
import { FakeAgents, type Reply } from "./discovery-harness.js";
import { blockHead } from "./block-fixtures.js";
import { publishingRepository } from "./publication-fixtures.js";
import { fixtureRules } from "./review-rules-fixtures.js";

const file = "workflow/blocks/facts.mjs";
const reads = (text: string) => `${blockHead}\nsay({ output: ${text} });\n`;
const broken = reads('{ size: asked.input.size, names: asked.input.names.split(" ") }');
const mended = reads("{ size: asked.input.size, names: asked.input.names }");
const plan = {
  outcome: "repair", cause: "It takes the names for one text.", reason: "The request has a list.",
  title: "Take the names as a list", instructions: ["Pass them on."], effect: null,
};
const changed = { outcome: "changed", reason: "As planned.", summary: "Passes the names on." };
const approve = { verdict: "approve", findings: [], summary: "Sound." };

type Script = {
  readonly place?: BlockPlace;
  readonly plan?: object;
  readonly rounds?: readonly Readonly<Record<string, string>>[];
  readonly gate?: () => GateState;
  /** What ends the lines of the block in the project's repository. */
  readonly lineEnd?: string;
};

/** A project with a block of its own that breaks on a list of names. */
function project(script: Script = {}) {
  const entry = {
    name: "facts", does: "Says what a file holds.", places: [script.place ?? "read-fixtures"],
    command: ["node", "facts.mjs"], files: ["facts.mjs"], minutes: 1,
  };
  const list = JSON.stringify({ schemaVersion: 1, blocks: [entry] });
  const files = {
    [file]: broken.replaceAll("\n", script.lineEnd ?? "\n"), "workflow/blocks/blocks.json": list, "src/a.txt": "a\n", ".gitignore": "out/\n",
  };
  const { gate } = script;
  const repository = publishingRepository(files, gate === undefined ? {} : { gate });
  const { folder, git, gh, lines, pulls } = repository;
  const rounds = script.rounds ?? [{ [file]: mended }];
  let round = 0;
  const fake = new FakeAgents((job: AgentJob<unknown>): Reply => {
    if (job.kind === "self-plan") return { answer: script.plan ?? plan };
    if (job.kind === "self-review") return { answer: approve };
    for (const [path, text] of Object.entries(rounds[Math.min(round++, rounds.length - 1)]!)) {
      mkdirSync(dirname(join(job.workspace.folder, path)), { recursive: true });
      writeFileSync(join(job.workspace.folder, path), text);
    }
    return { answer: changed };
  });
  const selfFolder = join(folder, "out", "self");
  let clock = Date.parse("2026-12-29T10:00:00Z");
  let ids = 0;
  const dependencies: BlockRepairDependencies = {
    harness: harnessRoot, repositoryRoot: folder, project: folder, git, worktrees: new Worktrees(git, folder),
    host: gitHubHost(git, gh), agents: () => fake, createScratchFolder, store: new InMemoryStore(),
    settings: resolveAgentSettings(undefined, {}), names: ["DESKTOP-1"],
    reviewRules: () => fixtureRules, openSpec: processOpenSpecCli(harnessRoot),
    quota: new QuotaWaiter("process-1", async () => {}), selfFolder,
    newRepairId: () => `self-${++ids}`, runFiles: () => ({ folders: [] }),
    node: async () => ({ passed: true, output: "" }), check: async () => null,
    now: () => new Date(clock), log: (line) => void lines.push(line),
    sleep: async (milliseconds) => void (clock += milliseconds), stopRequested: () => false,
  };
  /** Runs the block, as a step of the loop does; what it says when it breaks. */
  const run = async () => {
    const block = readBlocks(harnessRoot, folder).get("facts") as ProgramBlock;
    const work = {
      place: entry.places[0]!, folders: { project: folder, work: folder },
      input: { size: 1, names: ["a", "b"] },
    };
    const at = join(folder, "out", `run-${++ids}`);
    return runBlock(block, work, at).then(() => null, (error: Error) => error.message);
  };
  const failure = async (): Promise<LoopFailure> => ({
    loopId: "loop-1", exitStatus: 3,
    log: ["Loop loop-1: thread 1 is wf-1.", ...`Setup error: ${await run()}`.split("\n")],
  });
  return {
    ...repository, fake, dependencies, run, failure,
    kinds: () => fake.calls.map(({ kind }) => kind),
    outcomes: () => readRepairs(blockRepairsFolder(selfFolder)).map(({ outcome }) => outcome),
    here: () => readFileSync(join(folder, file), "utf8"),
    pulls,
  };
}

test("a block that judges nothing is repaired, merged once CI passed, and runs from then on", async () => {
  const its = project();
  its.onMain({ "src/a.txt": "theirs\n" });
  writeFileSync(join(its.folder, "src", "a.txt"), "a person's edit\n");
  its.plain("add", "src/a.txt");
  const result = await repairBlock(its.dependencies, await its.failure());
  deepEqual([result?.goOn, its.outcomes()], [true, ["merged"]], result?.reason);
  deepEqual(its.kinds(), ["self-plan", "self-dev", "self-review"]);
  const [pull] = its.pulls;
  match(pull!.branch, /^loop-self\/self-/);
  equal(pull!.state, "MERGED");
  match(pull!.body, /judges nothing\. The loop repaired it/);
  const paths = its.plain("diff", "--name-only", `${pull!.headCommit}^`, pull!.headCommit);
  equal(paths, file);
  equal(await its.run(), null);
  // Only the block came here: neither somebody's other change nor the edit that was staged.
  equal(its.plain("show", "--format=", "--name-only", "HEAD"), file);
  equal(its.plain("status", "--porcelain"), "M  src/a.txt");
  match(its.plain("log", "-1", "--format=%B"), /Change-Origin: evolution/);
});

test("a repaired block keeps the line ends that it has in the project's repository", async () => {
  const its = project({ lineEnd: "\r\n" });
  const result = await repairBlock(its.dependencies, await its.failure());
  deepEqual([result?.goOn, its.kinds().length], [true, 3], result?.reason);
  equal(its.here(), mended.replaceAll("\n", "\r\n"));
  // One line changed, not every line.
  const [pull] = its.pulls;
  const changed = its.plain("diff", "--numstat", `${pull!.headCommit}^`, pull!.headCommit);
  equal(changed, `1\t1\t${file}`);
});

test("a change that does not mend the block, or touches something else, is sent back", async () => {
  const list = "workflow/blocks/blocks.json";
  const its = project({
    rounds: [
      { [file]: mended, [list]: "{}", "test/new.mjs": "" },
      { [file]: `${mended}fetch(asked.input.at);\n` },
      { [file]: broken.replace("split", "splitText") },
      { [file]: mended },
    ],
  });
  const result = await repairBlock(its.dependencies, await its.failure());
  equal(result?.goOn, true, result?.reason);
  const told = its.fake.calls.filter(({ kind }) => kind === "self-dev").map(({ prompt }) => prompt);
  match(told[1]!, /blocks\.json is no file of the block/);
  match(told[1]!, /test\/new\.mjs is no file of the block/);
  match(told[2]!, /an added line uses what a repair may not/);
  match(told[3]!, /The block still breaks on the same request:[^]*splitText/);
  equal(its.onDefault(list).startsWith('{"schemaVersion"'), true);
});

test("the repair of a block that judges stays open for a person, and the loop waits for them", async () => {
  const missing = project({ place: "measure" });
  await repairBlock(missing.dependencies, await missing.failure());
  deepEqual([missing.pulls.length, missing.outcomes()], [0, ["gave_up"]]);

  const its = project({ place: "measure", plan: { ...plan, effect: "neutral" } });
  const failure = await its.failure();
  const result = await repairBlock(its.dependencies, failure);
  const [pull] = its.pulls;
  deepEqual([result?.goOn, result?.waitsFor, its.outcomes()], [false, pull!.url, ["proposed"]]);
  match(pull!.branch, /^loop-proposal\//);
  equal((await repairBlock(its.dependencies, failure))?.waitsFor, pull!.url);
  deepEqual([pull!.state, its.here(), its.kinds().length], ["OPEN", broken, 3]);

  Object.assign(pull!, { state: "CLOSED" });
  const closed = await repairBlock(its.dependencies, failure);
  deepEqual([closed?.goOn, closed?.waitsFor], [false, undefined]);
  match(closed!.reason, /closed without a merge/);
  // Mended by a person, it is taken in without a job.
  its.onMain({ [file]: mended });
  equal((await repairBlock(its.dependencies, failure))?.goOn, true);
  deepEqual([await its.run(), its.kinds().length], [null, 3]);
});

test("a failure whose cause lies elsewhere is left to the harness's own repair", async () => {
  const its = project({ plan: { ...plan, outcome: "out_of_reach", title: "", instructions: [] } });
  const other = { loopId: "loop-1", exitStatus: 3, log: ["Setup error: no disk"] };
  equal(await repairBlock(its.dependencies, other), null);
  const failure = await its.failure();
  equal(await repairBlock(its.dependencies, failure), null);
  equal(await repairBlock(its.dependencies, failure), null);
  deepEqual([its.kinds(), its.outcomes()], [["self-plan"], ["out_of_reach"]]);
});

test("a block that answers now, or was edited here, costs no job", async () => {
  const its = project();
  const failure = await its.failure();
  writeFileSync(join(its.folder, file), `${broken}// edited\n`);
  const edited = await repairBlock(its.dependencies, failure);
  match(edited!.reason, /'facts' here is not the one on main/);
  its.plain("checkout", "--", file);

  const request = join(its.folder, "out", "blocks", "broken", "facts-1", "request.json");
  writeFileSync(request, readFileSync(request, "utf8").replace(/\[\s*"a",\s*"b"\s*\]/, '"a b"'));
  const now = await repairBlock(its.dependencies, failure);
  deepEqual([now?.goOn, its.outcomes()], [true, ["not_code"]], now?.reason);
  equal((await repairBlock(its.dependencies, failure))?.goOn, false);
  deepEqual([its.kinds(), its.pulls.length], [[], 0]);
});

test("a repair that CI refuses stays unmerged, and the block as it is", async () => {
  const its = project({ gate: () => "failed" });
  const result = await repairBlock(its.dependencies, await its.failure());
  deepEqual([result?.goOn, its.outcomes(), its.here()], [false, ["not_merged"], broken]);
  ok(its.pulls.every(({ state }) => state === "OPEN"));
});
