import { deepStrictEqual, equal, notEqual, ok, rejects } from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { resolveAgentSettings } from "../src/agents/agent-settings.js";
import { projectBlocksFolder } from "../src/blocks/block-lists.js";
import { addBlock } from "./block-fixtures.js";
import { fixtureCoverageGoal } from "./goal-fixtures.js";
import { fixtureAgents } from "./agent-fixtures.js";
import { fixtureCaseFile, planCases, type PlannedCase } from "../src/cases/case-plan.js";
import { startOptions, suiteFileName } from "../src/cases/suite.js";
import { parseArguments } from "../src/options/arguments.js";
import { delay } from "../src/host/desktop-lane.js";
import type { HostCommand, HostRunner } from "../src/host/host-runner.js";
import { SetupError } from "../src/host/setup-error.js";
import type { RunOptions } from "../src/options/run-options.js";
import { workflowPaths } from "../src/paths.js";
import { CaptureStep, type CaptureDependencies } from "../src/steps/capture-step.js";
import { remoteBatch } from "../src/steps/side-by-side.js";
import type { ComparePicturesRequest, PicturesStatus } from "../src/blocks/compare-pictures.js";
import { CompareStep, requireCurrentReport, type CompareDependencies } from "../src/steps/compare-step.js";
import { sha256File } from "../src/steps/fingerprint.js";
import { createScratchFolder } from "../src/host/scratch-folder.js";
import { currentFingerprints, fingerprintInputs, type ChangeableInput, type InputFingerprints } from "../src/steps/input-fingerprints.js";
import { captureKey, compareKey } from "../src/steps/step-keys.js";
import type { StepContext, StepMode, StepOutcome } from "../src/steps/step-outcome.js";
import { StepStore } from "../src/steps/step-store.js";

const fingerprints: InputFingerprints = {
  canonicalExecutable: "exe", canonicalSupport: "support", canonicalSupportStat: "stat", tessdata: "default", candidate: "candidate", overlay: "none",
  captureTools: "ct", compareTools: "mt", candidateSource: "src", environment: "env",
};

const options: RunOptions = {
  caseFile: "cases.json", cases: [], captures: [], settingsOverlay: null, threshold: null, canonicalCache: "C:/cache",
  canonicalCacheSource: "option", noOcr: false, tessdata: null, only: null, recapture: false,
  diagnosis: false, agents: resolveAgentSettings(fixtureAgents), unattended: false, certificates: "certificates", repair: null, widening: false,
};

function parseStart(args: string[]) {
  const command = parseArguments(args);
  if (command.kind !== "start") throw new Error(`expected start, got ${command.kind}`);
  return command.arguments;
}

function scratch(): string {
  return mkdtempSync(join(tmpdir(), "workflow-steps-"));
}

function plannedCase(root: string): PlannedCase {
  const fixturePath = join(root, "Alpha.chum");
  writeFileSync(fixturePath, "fixture");
  return {
    name: "build-Alpha", characterFile: "Alpha.chum", fixturePath, mode: "build",
    actions: [{ type: "capture", name: "common" }], startupDelaySeconds: 3, settleMilliseconds: 300, captureFilter: null,
  };
}

/** Plays the capture runner and the block that compares pictures: writes their files and returns scripted statuses. */
class FakeHost implements HostRunner {
  readonly commands: HostCommand[] = [];
  readonly lanes = ["desktop"];
  environment = "e".repeat(64);
  environmentReads = 0;
  /** Holds every capture until it is released. */
  gate: Promise<void> | null = null;
  captureStatus = 1;
  readonly compares: ComparePicturesRequest[] = [];
  /** What the comparison of pictures ends with; null when its block breaks. */
  compareStatus: PicturesStatus | null = "differences";
  reportStatus: string | null = "differences";
  screenshots = false;
  extraCase: string | null = null;
  private runs = 0;

  constructor(private readonly root: string) {}

  private coveredCases(planned: string): { case: string }[] {
    return [{ case: planned }, ...(this.extraCase === null ? [] : [{ case: this.extraCase }])];
  }

  async run(command: HostCommand): Promise<number> {
    const option = (name: string) => command.args[command.args.indexOf(name) + 1]!;
    if (command.args.includes("--environment-fingerprint-file")) {
      this.environmentReads++;
      writeFileSync(option("--environment-fingerprint-file"), `${this.environment}\n`);
      return 0;
    }
    this.commands.push(command);
    if (command.resource === "desktop") {
      await this.gate;
      const runFolder = join(this.root, "runs", `run-${++this.runs}`);
      mkdirSync(runFolder, { recursive: true });
      for (const file of ["summary.json", "results.json"]) writeFileSync(join(runFolder, file), `${file} ${this.runs}`);
      writeFileSync(join(runFolder, "coverage.json"), JSON.stringify({ cases: this.coveredCases(option("--case")), run: this.runs }));
      if (this.screenshots) {
        for (const side of ["canonical", "candidate"]) {
          mkdirSync(join(runFolder, "captures", "build-Alpha", side), { recursive: true });
          writeFileSync(join(runFolder, "captures", "build-Alpha", side, "common.png"), `png ${side} ${this.runs}`);
        }
      }
      if (command.args.includes("--ui-tree")) {
        mkdirSync(join(runFolder, "ui-trees", "build-Alpha"), { recursive: true });
        writeFileSync(join(runFolder, "ui-trees", "build-Alpha", "common.json"), `tree ${this.runs}`);
      }
      writeFileSync(option("--run-folder-file"), runFolder);
      return this.captureStatus;
    }
    throw new Error(`unexpected command ${command.label}`);
  }

  readonly compare: CompareDependencies["compare"] = async (_label, request) => {
    this.compares.push(request);
    if (this.compareStatus === null) throw new SetupError("the block broke");
    mkdirSync(join(request.run, "compare"), { recursive: true });
    if (this.reportStatus !== null) writeFileSync(join(request.run, "compare", "report.json"), JSON.stringify({ status: this.reportStatus }));
    return this.compareStatus;
  };
}

function setup(root = scratch(), round?: CaptureDependencies["round"], sideBySide?: CaptureDependencies["sideBySide"]) {
  const host = new FakeHost(root);
  const lines: string[] = [];
  const dependencies = {
    paths: workflowPaths(root, root), host, store: new StepStore(join(root, "steps")), log: (line: string) => lines.push(line),
    now: () => new Date("2026-10-01T00:00:00Z"),
  };
  let apps = { ...fingerprints };
  const changedInputs = async (_paths: unknown, _options: unknown, expected: InputFingerprints, names: readonly ChangeableInput[]) =>
    names.filter((name) => apps[name] !== expected[name]);
  const capture = new CaptureStep({ ...dependencies, createScratchFolder, changedInputs, ...(round === undefined ? {} : { round }), ...(sideBySide === undefined ? {} : { sideBySide }) });
  const compare = new CompareStep({ ...dependencies, compare: host.compare, changedInputs });
  const context = (mode: StepMode = "run", threadId = "t1", runOptions: RunOptions = options): StepContext =>
    ({ threadId, options: runOptions, fingerprints, mode });
  return { root, host, lines, capture, compare, context, setApps: (value: typeof apps) => { apps = value; } };
}

test("the capture key changes with every input", () => {
  const root = scratch();
  const item = plannedCase(root);
  const environment = "e".repeat(64);
  const base = captureKey(item, "fixture", environment, options, fingerprints).key;
  const variants = [
    captureKey({ ...item, name: "other" }, "fixture", environment, options, fingerprints),
    captureKey({ ...item, actions: [] }, "fixture", environment, options, fingerprints),
    captureKey({ ...item, settleMilliseconds: 1 }, "fixture", environment, options, fingerprints),
    captureKey({ ...item, captureFilter: ["common"] }, "fixture", environment, options, fingerprints),
    captureKey(item, "other", environment, options, fingerprints),
    captureKey(item, "fixture", "f".repeat(64), options, fingerprints),
    captureKey(item, "fixture", environment, { ...options, threshold: 0.1 }, fingerprints),
    captureKey(item, "fixture", environment, { ...options, canonicalCache: null }, fingerprints),
    ...(Object.keys(fingerprints) as (keyof InputFingerprints)[]).filter((name) => name !== "compareTools" && name !== "tessdata" && name !== "canonicalSupportStat" && name !== "candidateSource" && name !== "environment")
      .map((name) => captureKey(item, "fixture", environment, options, { ...fingerprints, [name]: "changed" })),
  ];
  for (const variant of variants) notEqual(variant.key, base);
  equal(captureKey(item, "fixture", environment, { ...options, canonicalCache: "D:/elsewhere" }, fingerprints).key, base);
  equal(captureKey(item, "fixture", environment, options, { ...fingerprints, compareTools: "changed" }).key, base);
  equal(captureKey(item, "fixture", environment, options, { ...fingerprints, canonicalSupportStat: "changed" }).key, base);
  // The recorded source guards diagnosis only; it is not part of a step key, so recorded steps stay valid.
  equal(captureKey(item, "fixture", environment, options, { ...fingerprints, candidateSource: "changed" }).key, base);
  // The environment enters a key as its own argument, read again for every capture; the thread's is only a guard for later runs.
  equal(captureKey(item, "fixture", environment, options, { ...fingerprints, environment: "changed" }).key, base);
  const compareBase = compareKey("k", "r", "c", options, fingerprints).key;
  for (const variant of [compareKey("x", "r", "c", options, fingerprints), compareKey("k", "x", "c", options, fingerprints),
    compareKey("k", "r", "x", options, fingerprints), compareKey("k", "r", "c", { ...options, noOcr: true }, fingerprints),
    compareKey("k", "r", "c", options, { ...fingerprints, tessdata: "changed" }), compareKey("k", "r", "c", options, { ...fingerprints, compareTools: "x" })]) {
    notEqual(variant.key, compareBase);
  }
});

test("a completed capture and compare are reused by a later thread with the same inputs", async () => {
  const { root, host, capture, compare, context } = setup();
  const item = plannedCase(root);
  const first = await capture.run(context(), item);
  const compared = await compare.run(context(), first);
  deepStrictEqual([first.status, first.reusedFrom, compared.status, compared.reusedFrom], [1, null, 1, null]);
  const [captureCommand] = host.commands;
  equal(captureCommand!.resource, "desktop");
  ok(captureCommand!.args.includes("--canonical-cache"));
  deepStrictEqual(host.compares, [
    { run: first.runFolder, readText: true, textData: null, folder: join(first.runFolder, "compare-runs") },
  ]);

  const again = await capture.run(context("run", "t2"), item);
  const comparedAgain = await compare.run(context("run", "t2"), again);
  deepStrictEqual([host.commands.length, host.compares.length], [1, 1]);
  deepStrictEqual([again.runFolder, again.reusedFrom, comparedAgain.reusedFrom], [first.runFolder, "t1", "t1"]);
});

test("a changed output makes the step run again", async () => {
  const { root, host, lines, capture, context } = setup();
  const item = plannedCase(root);
  const first = await capture.run(context(), item);
  writeFileSync(join(first.runFolder, "results.json"), "edited");
  const second = await capture.run(context(), item);
  equal(host.commands.length, 2);
  notEqual(second.runFolder, first.runFolder);
  ok(lines.some((line) => line.includes("changed since it was recorded")));
});

test("steps with execution or analysis failures are not recorded", async () => {
  const { root, host, capture, compare, context } = setup();
  const item = plannedCase(root);
  host.captureStatus = 2;
  const failed = await capture.run(context(), item);
  equal(failed.status, 2);
  await capture.run(context(), item);
  equal(host.commands.filter((command) => command.resource === "desktop").length, 2);
  host.compareStatus = "analysis-failures";
  host.reportStatus = "analysis-failures";
  await compare.run(context(), failed);
  await compare.run(context(), failed);
  equal(host.compares.length, 2);
});

test("setup errors from the tools and missing outputs are setup errors and are not recorded", async () => {
  const { root, host, capture, compare, context } = setup();
  const item = plannedCase(root);
  host.captureStatus = 3;
  await rejects(capture.run(context(), item), SetupError);
  const key = captureKey(item, await sha256File(item.fixturePath), "e".repeat(64), options, fingerprints).key;
  equal((await new StepStore(join(root, "steps")).lookup("capture", key)).found, "none");
  host.captureStatus = 0;
  const ok0 = await capture.run(context(), item);
  host.compareStatus = "clear";
  await rejects(compare.run(context(), ok0), /has status 'differences'/);
  // The report of the comparison above does not stand in for one that this one did not write.
  host.compareStatus = "differences";
  host.reportStatus = null;
  await rejects(compare.run(context(), ok0), /ended with 'differences' but wrote no/);
  host.compareStatus = null;
  await rejects(compare.run(context(), ok0), /the block broke/);
  equal(host.compares.length, 3);
});

test("reuse-only steps fail with a setup error naming the case when nothing is recorded", async () => {
  const { root, capture, context } = setup();
  await rejects(capture.run(context("reuse-only"), plannedCase(root)), (error: Error) => error instanceof SetupError && error.message.includes("build-Alpha"));
});

test("a capture fails when the apps or the tools changed since the thread started", async () => {
  const { root, host, capture, context, setApps } = setup();
  const item = plannedCase(root);
  for (const name of ["candidate", "captureTools", "canonicalExecutable", "canonicalSupportStat", "overlay"] as const) {
    setApps({ ...fingerprints, [name]: "rebuilt" });
    await rejects(capture.run(context(), item), new RegExp(`Inputs changed since the thread started \\(${name}\\)`));
  }
  equal(host.commands.length, 0);
});

test("a compare fails when the comparer changed since the thread started", async () => {
  const { root, host, capture, compare, context, setApps } = setup();
  const captured = await capture.run(context(), plannedCase(root));
  setApps({ ...fingerprints, compareTools: "rebuilt" });
  await rejects(compare.run(context(), captured), /compareTools/);
  equal(host.compares.length, 0);
});

test("a changed environment is a different capture step", async () => {
  const { root, host, capture, context } = setup();
  const item = plannedCase(root);
  const first = await capture.run(context(), item);
  host.environment = "a".repeat(64);
  const second = await capture.run(context("run", "t2"), item);
  equal(second.reusedFrom, null);
  notEqual(second.key, first.key);
  equal(host.commands.length, 2);
  host.environment = "not a hash";
  await rejects(capture.run(context(), item), /not a SHA-256/);
});

test("--recapture runs the step again and records the new run", async () => {
  const { root, host, lines, capture, context } = setup();
  const item = plannedCase(root);
  const first = await capture.run(context(), item);
  const again = await capture.run(context("run", "t2", { ...options, recapture: true }), item);
  equal(host.commands.length, 2);
  notEqual(again.runFolder, first.runFolder);
  ok(lines.some((line) => line.includes("--recapture")));
  const reused = await capture.run(context("run", "t3"), item);
  deepStrictEqual([reused.runFolder, reused.reusedFrom], [again.runFolder, "t2"]);
});

test("a capture recorded from the fixture case file is reused for the same case planned from a thread's suite", async () => {
  const { root, host, capture, context } = setup();
  mkdirSync(join(root, "parity", "fixtures", "characters"), { recursive: true });
  writeFileSync(join(root, "parity", "fixtures", "characters", "Alpha.chum"), "fixture");
  mkdirSync(join(root, "parity", "cases"), { recursive: true });
  writeFileSync(fixtureCaseFile(root), JSON.stringify({
    startupDelaySeconds: 3, settleMilliseconds: 300, sequences: {}, modeActions: { build: [{ type: "capture", name: "common" }], career: [] },
    characters: [{ path: "../fixtures/characters/Alpha.chum", mode: "build" }],
  }));
  const fixtureOptions = { ...options, caseFile: fixtureCaseFile(root) };
  const first = await capture.run(context("run", "t1", fixtureOptions), planCases(fixtureOptions.caseFile, [], []).cases[0]!);

  const suiteOptions = startOptions(parseStart([]), {}, { LOCALAPPDATA: root }, root, join(root, "threads", "t2"));
  equal(suiteOptions.caseFile, join(root, "threads", "t2", suiteFileName));
  const fromSuite = await capture.run(context("run", "t2", { ...options, caseFile: suiteOptions.caseFile }), planCases(suiteOptions.caseFile, [], []).cases[0]!);
  deepStrictEqual([fromSuite.runFolder, fromSuite.reusedFrom, host.commands.length], [first.runFolder, "t1", 1]);
});

test("a capture step records the candidate's UI trees and keeps them with its outputs", async () => {
  const { root, host, lines, capture, context } = setup();
  const item = plannedCase(root);
  const first = await capture.run(context(), item);
  ok(host.commands[0]!.args.includes("--ui-tree"), host.commands[0]!.args.join(" "));
  // Records made before capture runs recorded trees have the earlier format, so they miss.
  ok(captureKey(item, "fixture", "e".repeat(64), options, fingerprints).lines.includes("format:capture/2"));
  equal((await capture.run(context("run", "t2"), item)).reusedFrom, "t1");
  writeFileSync(join(first.runFolder, "ui-trees", "build-Alpha", "common.json"), "edited");
  const second = await capture.run(context("run", "t3"), item);
  notEqual(second.runFolder, first.runFolder);
  ok(lines.some((line) => line.includes("common.json") && line.includes("changed since it was recorded")), lines.join("\n"));
});

test("a record is stale when a screenshot changed or disappeared", async () => {
  const { root, host, lines, capture, context } = setup();
  const item = plannedCase(root);
  host.screenshots = true;
  const first = await capture.run(context(), item);
  writeFileSync(join(first.runFolder, "captures", "build-Alpha", "canonical", "common.png"), "edited");
  const second = await capture.run(context(), item);
  notEqual(second.runFolder, first.runFolder);
  ok(lines.some((line) => line.includes("common.png") && line.includes("changed since it was recorded")));
  rmSync(join(second.runFolder, "captures", "build-Alpha", "candidate", "common.png"));
  const third = await capture.run(context(), item);
  notEqual(third.runFolder, second.runFolder);
  ok(lines.some((line) => line.includes("no longer exists")));
});
test("a report another run replaced is not read by triage", async () => {
  const { root, host, capture, compare, context } = setup();
  const captured = await capture.run(context(), plannedCase(root));
  const compared = await compare.run(context(), captured);
  const store = new StepStore(join(root, "steps"));
  await requireCurrentReport(store, compared);
  writeFileSync(join(captured.runFolder, "compare", "report.json"), JSON.stringify({ status: "clear" }));
  await rejects(requireCurrentReport(store, compared), (error: Error) => error instanceof SetupError && /changed since it was recorded/.test(error.message) && error.message.includes(captured.runFolder));
  await requireCurrentReport(store, { ...compared, status: 2 });
  await rejects(requireCurrentReport(store, { ...compared, key: "0".repeat(64) }), /another run may have compared/);
  equal(host.commands.length + host.compares.length, 2);
});
test("a capture that also ran another case is a setup error and is not recorded", async () => {
  const { root, host, capture, context } = setup();
  const item = plannedCase(root);
  host.extraCase = "build-career-Alpha";
  await rejects(capture.run(context(), item), (error: Error) => error instanceof SetupError && /ran 2 cases \(build-Alpha, build-career-Alpha\)/.test(error.message));
  host.extraCase = null;
  const key = captureKey(item, await sha256File(item.fixturePath), host.environment, options, fingerprints).key;
  equal((await new StepStore(join(root, "steps")).lookup("capture", key)).found, "none");
  equal((await capture.run(context(), item)).reusedFrom, null);
});
test("the comparer's fingerprint covers its native files and language data but not debug symbols, and a --tessdata folder is fingerprinted by content", async () => {
  const root = scratch();
  const paths = workflowPaths(root, root);
  const files: Record<string, string> = {
    "Parity.Compare.dll": "a", "Parity.Compare.pdb": "s", "Tesseract.dll": "t", "x64/tesseract50.dll": "n", "tessdata/eng.traineddata": "d",
  };
  const write = (name: string, content: string) => {
    mkdirSync(join(paths.compareTools, name, ".."), { recursive: true });
    writeFileSync(join(paths.compareTools, name), content);
  };
  for (const [name, content] of Object.entries(files)) write(name, content);
  addBlock(root, "own", "compare-pictures", "say({});");
  const tessdata = join(root, "tessdata-elsewhere");
  mkdirSync(tessdata);
  writeFileSync(join(tessdata, "eng.traineddata"), "one");
  const read = async (tessdataFolder: string | null = null) =>
    currentFingerprints(paths, { settingsOverlay: null, tessdata: tessdataFolder }, ["compareTools", "tessdata"]);
  const base = await read();
  equal(base.tessdata, "default");
  write("Parity.Compare.pdb", "other symbols");
  equal((await read()).compareTools, base.compareTools);
  for (const name of ["Tesseract.dll", "x64/tesseract50.dll", "tessdata/eng.traineddata", "Parity.Compare.dll"]) {
    write(name, "changed");
    notEqual((await read()).compareTools, base.compareTools, name);
    write(name, files[name]!);
    equal((await read()).compareTools, base.compareTools);
  }
  // Another program of the project's block is another comparer.
  writeFileSync(join(projectBlocksFolder(root), "own.mjs"), "say();");
  notEqual((await read()).compareTools, base.compareTools);
  const given = await read(tessdata);
  notEqual(given.tessdata, "default");
  writeFileSync(join(tessdata, "eng.traineddata"), "two");
  notEqual((await read(tessdata)).tessdata, given.tessdata);
});

test("the settings files of the fixtures count as support files, by size and time and by content", async () => {
  const root = scratch();
  const paths = workflowPaths(root, root);
  const write = (path: string, content: string) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), content);
  };
  for (const folder of ["data", "lang", "settings", "sheets", "export"]) write(`bin/${folder}/file.xml`, folder);
  for (const file of ["bin/manifestdata.xml", "bin/manifestlang.xml", "bin/ChummerGenSR4.exe", "out/candidate/bin/ChummerGenSR4.exe"]) write(file, "x");
  write("parity/src/Parity.Capture/bin/Release/net10.0-windows/Parity.Capture.dll", "x");
  write("parity/src/Parity.Compare/bin/Release/net10.0-windows/Parity.Compare.dll", "x");
  addBlock(root, "own", "compare-pictures", "say({});");
  const read = () => fingerprintInputs(paths, { settingsOverlay: null, tessdata: null }, "environment");
  const without = await read();
  write("parity/fixtures/settings/rules.xml", "one rule");
  const base = await read();
  notEqual(base.canonicalSupport, without.canonicalSupport);
  write("parity/fixtures/settings/rules.xml", "another rule");
  const changed = await read();
  notEqual(changed.canonicalSupport, base.canonicalSupport);
  notEqual(changed.canonicalSupportStat, base.canonicalSupportStat);
});

test("captures that run together share one reading of the environment, and the next group reads again", async () => {
  const { host, capture, context, root } = setup();
  const alpha = plannedCase(root);
  const beta = { ...alpha, name: "build-Beta" };
  let release: () => void = () => {};
  host.gate = new Promise((resolve) => {
    release = resolve;
  });
  const first = capture.run(context(), alpha);
  while (host.environmentReads === 0) await new Promise((resolve) => setTimeout(resolve, 5));
  // The second capture starts while the first drives its lane.
  const second = capture.run(context(), beta);
  await new Promise((resolve) => setTimeout(resolve, 50));
  release();
  await Promise.all([first, second]);
  equal(host.environmentReads, 1);
  await capture.run(context(), { ...alpha, name: "build-Gamma" });
  equal(host.environmentReads, 2);
});
/** A thread that only covers, with `count` cases, whose desktop a person uses; `status` is what each remote run ends with. */
function covering(count: number, status: (name: string) => 0 | 1 | 2 | null, sideBySide?: CaptureDependencies["sideBySide"]) {
  const root = scratch();
  const covers = { ...options, goal: { coverage: fixtureCoverageGoal } } as RunOptions;
  const batches: (readonly string[])[] = [];
  let environment: string | null = null;
  const apps: (string | undefined)[] = [];
  let begin = () => {};
  const begun = new Promise<void>((resolve) => { begin = resolve; });
  const round: NonNullable<CaptureDependencies["round"]> = {
    environment: () => environment,
    async captureThere(request) {
      const taken = await round.capture(request);
      if (taken === null) throw new SetupError("no answer for hours");
      return taken;
    },
    async capture({ cases, isSplit, hasTrees, countedLibrary }) {
      apps.push(countedLibrary);
      deepStrictEqual([isSplit, hasTrees], [true, true]);
      batches.push(cases);
      begin();
      if (cases.some((name) => status(name) === null)) return null;
      environment = "f".repeat(64);
      const runs = cases.map((name) => {
        const runFolder = join(root, "remote", `${batches.length}-${name}`);
        mkdirSync(runFolder, { recursive: true });
        for (const file of ["summary.json", "results.json"]) writeFileSync(join(runFolder, file), file);
        writeFileSync(join(runFolder, "coverage.json"), JSON.stringify({ cases: [{ case: name }] }));
        return { status: status(name)!, runFolder };
      });
      return { environment, app: "a".repeat(64), runs };
    },
  };
  const run = setup(root, round, sideBySide);
  const items = Array.from({ length: count }, (_, index) => ({ ...plannedCase(root), name: `case-${index}` }));
  const captureAll = async (thread: string, from: CaptureStep = run.capture) => {
    const outcomes = [];
    for (const [index, item] of items.entries()) outcomes.push(await from.run(run.context("run", thread, covers), item, items.slice(index + 1)));
    return outcomes;
  };
  return { ...run, items, batches, apps, begun, covers, captureAll, round };
}

test("a thread that only covers has its cases captured remotely, in batches, and a later one reuses them", async () => {
  const run = covering(remoteBatch + 2, (name) => (name === "case-1" ? 2 : 0));
  const outcomes = await run.captureAll("t1");
  deepStrictEqual(run.batches.map((cases) => cases.length), [remoteBatch, 2]);
  deepStrictEqual(outcomes.map((outcome) => outcome.case), run.items.map((item) => item.name));
  deepStrictEqual(outcomes.map((outcome) => outcome.reusedFrom).filter((thread) => thread !== null), []);
  equal(outcomes[1]!.status, 2);
  equal(run.host.commands.length, 0);
  // What ran to its end is known; the case that failed is taken again, alone.
  const again = await run.captureAll("t2");
  deepStrictEqual(run.batches.slice(2), [["case-1"]]);
  deepStrictEqual([again[0]!.reusedFrom, again[1]!.reusedFrom], ["t1", null]);
  equal(again[0]!.key, outcomes[0]!.key);
  notEqual(again[0]!.key, captureKey(run.items[0]!, await sha256File(run.items[0]!.fixturePath), "e".repeat(64), run.covers, fingerprints).key);
});

test("two lanes share one remote run, and a case that no remote machine took is captured here", async () => {
  const run = covering(3, () => 0);
  const [first, second, third] = run.items as [PlannedCase, PlannedCase, PlannedCase];
  const context = run.context("run", "t1", run.covers);
  // The second lane asks while the first one's run is under way; the other way round there would be two runs.
  const later = run.begun.then(() => run.capture.run(context, second, [third]));
  const outcomes = await Promise.all([run.capture.run(context, first, [second, third]), later]);
  deepStrictEqual(outcomes.map((outcome) => outcome.case), ["case-0", "case-1"]);
  deepStrictEqual(run.batches, [["case-0", "case-1", "case-2"]]);

  const silent = covering(1, () => null);
  const [outcome] = await silent.captureAll("t1");
  equal(outcome!.status, 1);
  equal(silent.host.commands.length, 1);
});

test("several batches and this machine capture a covering thread side by side, with a record of each case", async () => {
  let isFree = true;
  const run = covering(30, () => 0, {
    batches: 2, isPaused: () => false, furtherPlace: () => () => undefined, delay: (_milliseconds, signal) => delay(5, signal),
    isFree: async () => { const was = isFree; isFree = false; return was; },
  });
  const outcomes = await run.captureAll("t1");
  deepStrictEqual(outcomes.map((outcome) => outcome.case), run.items.map((item) => item.name));
  deepStrictEqual(run.batches.map((cases) => cases[0]), ["case-1", "case-11", "case-21"]);
  equal(run.host.commands.length, 1);
  deepStrictEqual(outcomes.map((outcome) => outcome.reusedFrom).filter((thread) => thread !== null), []);
  const again = await run.captureAll("t2");
  deepStrictEqual([run.batches.length, run.host.commands.length, new Set(again.map((outcome) => outcome.reusedFrom))], [3, 1, new Set(["t1"])]);
  // A thread that repairs stays in its one place.
  await run.capture.run(run.context("run", "t3"), { ...run.items[0]!, name: "other" }, []);
  deepStrictEqual([run.batches.length, run.host.commands.length], [3, 2]);
  run.setApps({ ...fingerprints, candidate: "other" });
  await rejects(run.capture.run(run.context("run", "t4", run.covers), run.items[0]!), /Inputs changed/);
});

test("a thread that repairs in a remote place captures there with its own app, and never here", async () => {
  const run = covering(3, (name) => (name === "case-2" ? null : 1));
  const context = { ...run.context(), fingerprints: { ...fingerprints, remoteEnvironment: "f".repeat(64) } };
  const [first, second, third] = run.items as [PlannedCase, PlannedCase, PlannedCase];
  const outcome = await run.capture.run(context, first, [second]);
  equal(outcome.key, captureKey(first, await sha256File(first.fixturePath), "f".repeat(64), options, fingerprints).key);
  await run.capture.run(context, second);
  equal((await run.capture.run({ ...context, threadId: "t2" }, second)).reusedFrom, "t1");
  await run.capture.run(context, { ...first, captureFilter: ["common"] }, [second]);
  deepStrictEqual([run.batches, run.apps], [[["case-0", "case-1"], ["case-0"]], [undefined, undefined]]);
  await rejects(run.capture.run(context, third), /no answer for hours/);
  await rejects(setup().capture.run(context, first), /no `remoteDesktop`/);
  deepStrictEqual([run.host.commands.length, run.host.environmentReads], [0, 0]);
});

test("a thread that repairs captures here, and so does one whose cases show only some captures", async () => {
  const run = covering(2, () => 0);
  await run.capture.run(run.context(), run.items[0]!, [run.items[1]!]);
  await run.capture.run(run.context("run", "t1", run.covers), { ...run.items[1]!, captureFilter: ["common"] });
  deepStrictEqual([run.batches.length, run.host.commands.length], [0, 2]);
});
