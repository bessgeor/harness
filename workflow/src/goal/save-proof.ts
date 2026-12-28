import { existsSync } from "node:fs";
import { join } from "node:path";
import { CaptureResultsSchema } from "../../../contracts/generated/typescript/parity-capture-results.js";
import { ExecutionCoverageSchema } from "../../../contracts/generated/typescript/parity-execution-coverage.js";
import { originalApp } from "../adapter.js";
import type { FileDifference, FilesComparer } from "../blocks/compare-files.js";
import type { PlannedCase } from "../cases/case-plan.js";
import { writeScenarioCaseFile, type ScenarioEntry } from "../discovery/scenario-cases.js";
import { SetupError } from "../host/setup-error.js";
import type { RunOptions } from "../options/run-options.js";
import { readDocument } from "../steps/read-document.js";
import type { LevelCapture } from "../widening/level-capture.js";

/**
 * The scenario every test character is saved in: its name is edited, it is saved and opened
 * again.
 */
const saveScenario = (): Pick<ScenarioEntry, "scenario" | "actions"> => originalApp().saveProof;

export type SavedSide = "canonical" | "candidate";

/** One saves run: its folder and, for each case, the character file both sides saved. */
export type SavesRun = {
  readonly runFolder: string;
  readonly cases: readonly { readonly name: string; readonly file: string }[];
};

/**
 * A run that did not save every character: whether only the candidate failed, which is then the
 * change's fault.
 */
export type LostSaves = {
  readonly runFolder: string;
  readonly candidateOnly: boolean;
  readonly reasons: readonly string[];
};

export function isLost(run: object): run is LostSaves {
  return "reasons" in run;
}

export type SavesRequest = {
  readonly label: string;
  readonly folder: string;
  readonly suite: readonly PlannedCase[];
  readonly executable: string;
  readonly options: RunOptions;
  /** The commit the executable was built from, for a run on a remote machine. */
  readonly remoteCommit?: string;
  /** The library whose methods the executable notes, when it is a copy of the original (see `LevelCaptureRequest`). */
  readonly countedLibrary?: string;
  /** Whether a remote machine may run this very executable (see `LevelCaptureRequest`). */
  readonly isAnywhere?: boolean;
  readonly signal?: AbortSignal;
};

/** Saves every test character of the suite with the released app and the build, both live. */
export async function runSaves(
  capture: LevelCapture,
  request: SavesRequest,
): Promise<SavesRun | LostSaves> {
  const { suite, options } = request;
  // The cases without a scenario are the test characters, each once.
  const characters = suite.filter((item) => !item.name.includes("@"));
  if (characters.length === 0)
    throw new SetupError(`${request.label}: the suite has no test character.`);
  const caseFile = join(request.folder, "saves-cases.json");
  const { startupDelaySeconds, settleMilliseconds } = characters[0]!;
  const { scenario, actions } = saveScenario();
  writeScenarioCaseFile(
    caseFile,
    { startupDelaySeconds, settleMilliseconds },
    characters.map(({ fixturePath, mode }) => ({ fixturePath, mode, scenario, actions })),
  );
  const cases = characters.map((item) => ({
    name: `${item.name}@${scenario}`,
    file: item.characterFile,
  }));
  const { status, runFolder } = await capture({
    label: request.label,
    cases: cases.map((item) => item.name),
    captures: null,
    candidateExecutable: request.executable,
    options: { ...options, caseFile, canonicalCache: null },
    ...(request.remoteCommit === undefined ? {} : { remoteCommit: request.remoteCommit }),
    ...(request.countedLibrary === undefined ? {} : { countedLibrary: request.countedLibrary }),
    ...(request.isAnywhere === undefined ? {} : { isAnywhere: request.isAnywhere }),
    ...(request.signal === undefined ? {} : { signal: request.signal }),
  });
  const coverage = readDocument(join(runFolder, "coverage.json"), ExecutionCoverageSchema);
  const results = readDocument(join(runFolder, "results.json"), CaptureResultsSchema);
  if (status !== 2 && coverage.valid && results.results.length >= cases.length)
    return { runFolder, cases };
  const failed = coverage.cases.flatMap((item) =>
    item.sides
      .filter((side) => side.failures.length > 0 || side.startupFailure !== undefined)
      .map((side) => ({
        side: side.side as SavedSide,
        text: `${item.case}: ${side.startupFailure ?? JSON.stringify(side.failures)}`,
      })),
  );
  return {
    runFolder,
    candidateOnly: failed.length > 0 && failed.every((item) => item.side === "candidate"),
    reasons:
      failed.length > 0
        ? failed.map((item) => `${item.side} ${item.text}`)
        : coverage.invalidReasons,
  };
}

/** A path segment as the capture runner writes a case's folder. */
const segment = (name: string) => name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_");

/** Where one side saved a character, or null when it did not. */
function saved(run: SavesRun, item: SavesRun["cases"][number], side: SavedSide): string | null {
  const path = join(run.runFolder, "characters", segment(item.name), side, item.file);
  return existsSync(path) ? path : null;
}

/** How saved files are compared, and where the runs of the comparison are kept. */
export type SavesComparison = {
  readonly compare: FilesComparer;
  readonly folder: string;
  readonly signal?: AbortSignal;
};

/**
 * The characters the build saved otherwise than the released app did; a file that is missing
 * differs.
 */
export async function differingSaves(
  run: SavesRun,
  { compare, ...kept }: SavesComparison,
): Promise<readonly FileDifference[]> {
  const files = run.cases.map((item) => {
    const expected = saved(run, item, "canonical");
    if (expected === null)
      throw new SetupError(`The released app saved no ${item.file} in ${run.runFolder}.`);
    return { name: item.name, expected, actual: saved(run, item, "candidate") };
  });
  const pairs = files.flatMap(({ actual, ...file }) =>
    actual === null ? [] : [{ ...file, actual }],
  );
  const texts = new Map(
    (await compare({ ...kept, pairs })).map(({ name, text }) => [name, text]),
  );
  return files.flatMap(({ name, actual }) => {
    const text = actual === null ? "the build saved no file" : texts.get(name);
    return text === undefined ? [] : [{ name, text }];
  });
}

/** Of the characters named, those the build saved otherwise than the accepted build did. */
export async function changedSaves(
  run: SavesRun,
  accepted: SavesRun,
  names: readonly string[],
  { compare, ...kept }: SavesComparison,
): Promise<readonly string[]> {
  const files = run.cases
    .filter(({ name }) => names.includes(name))
    .map((item) => ({
      name: item.name,
      expected: saved(accepted, item, "candidate"),
      actual: saved(run, item, "candidate"),
    }));
  const pairs = files.flatMap(({ name, expected, actual }) =>
    expected === null || actual === null ? [] : [{ name, expected, actual }],
  );
  const changed = new Set((await compare({ ...kept, pairs })).map(({ name }) => name));
  // A file that only one of the two builds saved is a change, one that neither saved is none.
  return files
    .filter(({ name, expected, actual }) =>
      expected === null || actual === null ? expected !== actual : changed.has(name),
    )
    .map(({ name }) => name);
}
