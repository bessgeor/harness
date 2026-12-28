// Runs on remote machines, from the project's default branch: takes the original's pictures of the
// cases that have none stored, twice each, and keeps those that are the same.
// `take <stored> <part> <machine> <machines>` makes one machine's part, `merge <stored> <parts>`
// adds the parts. Exit status: 0, or 3 on a setup error.
import { cpSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { z } from "zod";
import { ExecutionCoverageSchema } from "../../../contracts/generated/typescript/parity-execution-coverage.js";
import { originalApp } from "../adapter.js";
import { fixtureCaseFile, planCases, type PlannedCase } from "../cases/case-plan.js";
import { writeSuite } from "../cases/suite.js";
import { registryPaths } from "../discovery/registry.js";
import { createScratchFolder } from "../host/scratch-folder.js";
import { SetupError } from "../host/setup-error.js";
import { workflowPaths } from "../paths.js";
import { projectRoot } from "../project-root.js";
import { fingerprintFolder, sha256File } from "../steps/fingerprint.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";
import { readResults } from "../widening/attribution.js";
import { hostLevelCapture } from "../widening/level-capture.js";
import { Originals, shareOf, signature } from "./originals.js";
import { captureOptions, RemoteMachine } from "./remote-machine.js";

const currentFile = "current.json";
const CurrentSchema = z.array(z.string());

/** Cases of one capture run: few enough that a disturbed run costs little. */
const casesPerRun = 10;
/** No run starts later: GitHub ends a job after six hours, and what it took would be lost. */
const startMilliseconds = 5 * 60 * 60_000;

/** The cases of a run in which both sides ran to their end and every picture was the same twice. */
function alikeIn(runFolder: string, cases: readonly PlannedCase[]): Set<string> {
  const coverage = readDocument(join(runFolder, "coverage.json"), ExecutionCoverageSchema);
  const { results } = readResults(runFolder);
  const isAlike = ({ name }: PlannedCase) => {
    const sides = coverage.cases.find((item) => item.case === name)?.sides ?? [];
    const rows = results.filter((row) => row.case === name);
    const isWhole = sides.every(
      (side) => side.failures.length === 0 && side.startupFailure === undefined,
    );
    return sides.length === 2 && isWhole && rows.length > 0 && rows.every((row) => row.passed);
  };
  return new Set(cases.filter(isAlike).map((item) => item.name));
}

async function take(stored: string, part: string, machine: number, machines: number) {
  const started = Date.now();
  const log = (line: string) => console.log(line);
  const paths = workflowPaths(projectRoot);
  const root = paths.repositoryRoot;
  const original = join(paths.canonicalApp, originalApp().executable);
  const released = await sha256File(original);
  const suite = join(root, "out", "originals", "suite-cases.json");
  writeSuite(fixtureCaseFile(root), registryPaths(root), suite);
  const remote = new RemoteMachine(paths, log);
  await remote.buildTools();
  await remote.drawFirstText();
  const environment = await remote.environment("environment");
  const overlay = remote.overlay();
  const conditions = [
    `environment:${environment}`,
    `overlay:${await fingerprintFolder(overlay, true)}`,
    `app:${await fingerprintFolder(paths.canonicalApp, true)}`,
    `settings:${await fingerprintFolder(join(root, "parity", "fixtures", "settings"), true)}`,
  ];
  const { cases } = planCases(suite, [], []);
  const keys = new Map<string, string>();
  for (const item of cases)
    keys.set(item.name, signature(item, await sha256File(item.fixturePath), conditions));
  const known = new Originals(stored);
  const missing = cases.filter((item) => !known.has(keys.get(item.name)!));
  const own = shareOf(missing, machine, machines);
  log(`${cases.length} cases, ${missing.length} without stored pictures, ${own.length} for here.`);

  // The second take is of a copy, as the capture runner compares two apps.
  const copy = join(root, "out", "originals", "app");
  cpSync(paths.canonicalApp, copy, { recursive: true });
  const taken = new Originals(part);
  const left: string[] = [];
  let [hasRun, hasFailed] = [false, false];
  for (let at = 0; at < own.length; at += casesPerRun) {
    const some = own.slice(at, at + casesPerRun);
    if (Date.now() - started > startMilliseconds) {
      left.push(...own.slice(at).map((item) => item.name));
      break;
    }
    const cache = createScratchFolder("originals-", join(root, "out"));
    try {
      const { runFolder } = await hostLevelCapture(paths, remote.host, createScratchFolder)({
        label: `originals ${at + 1} to ${at + some.length}`,
        cases: some.map((item) => item.name),
        captures: null,
        candidateExecutable: join(copy, originalApp().executable),
        options: captureOptions({
          caseFile: suite,
          settingsOverlay: overlay,
          threshold: null,
          canonicalCache: cache.path,
        }),
      });
      hasRun = true;
      const alike = new Map([...alikeIn(runFolder, some)].map((name) => [name, keys.get(name)!]));
      const stores = taken.take(cache.path, alike, new Date());
      left.push(...some.map((item) => item.name).filter((name) => !stores.includes(name)));
      rmSync(runFolder, { recursive: true, force: true });
    } catch (error) {
      if (!(error instanceof SetupError)) throw error;
      // What the other runs took is kept.
      hasFailed = true;
      log(`These cases are left out: ${error.message}`);
      left.push(...some.map((item) => item.name));
    } finally {
      cache.remove();
    }
  }
  if ((await sha256File(original)) !== released)
    throw new SetupError("The original's executable changed during the work.");
  if (hasFailed && !hasRun) throw new SetupError("No run of these cases ended.");
  taken.save(new Set(keys.values()), new Date());
  writeDocument(join(part, currentFile), [...keys.values()]);
  log(`${taken.size} cases stored.`);
  if (left.length > 0)
    log(`::warning::${left.length} cases have no stored pictures: ${left.join(", ")}`);
}

function merge(stored: string, parts: string): void {
  const known = new Originals(stored);
  const current = new Set<string>();
  for (const name of readdirSync(parts)) {
    const part = join(parts, name);
    known.merge(new Originals(part));
    for (const key of readDocument(join(part, currentFile), CurrentSchema)) current.add(key);
  }
  known.save(current, new Date());
  console.log(`${known.size} cases stored, ${[...current].filter((key) => known.has(key)).length} of today's.`);
}

async function main([command, stored, folder, machine, machines]: readonly string[]) {
  if (stored === undefined || folder === undefined) throw new SetupError("See the file's head.");
  if (command === "merge") return merge(resolve(stored), resolve(folder));
  if (command === "take" && Number(machines) > 0)
    return take(resolve(stored), resolve(folder), Number(machine), Number(machines));
  throw new SetupError(`Unknown command ${command}.`);
}

await main(process.argv.slice(2)).catch((error: unknown) => {
  const isSetup = error instanceof SetupError;
  console.error(isSetup ? `Setup error: ${error.message}` : (error as Error).stack);
  process.exitCode = 3;
});
