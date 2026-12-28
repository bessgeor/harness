// Runs on a remote machine: does the desktop work that the project's checked-out commit asks for,
// and leaves the answer in a folder. Exit status: 0 with an answer, whatever it says, else 3.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { adapter } from "../adapter.js";
import { ProcessGoalHost } from "../goal/goal-host.js";
import { createScratchFolder } from "../host/scratch-folder.js";
import { SetupError } from "../host/setup-error.js";
import { workflowPaths } from "../paths.js";
import { projectRoot } from "../project-root.js";
import { hostAttemptBuild } from "../repair/attempt-host.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";
import { processBranchGit } from "../git/branch-git.js";
import { readResults } from "../widening/attribution.js";
import { hostLevelCapture } from "../widening/level-capture.js";
import { captureOptions, RemoteMachine } from "./remote-machine.js";
import {
  answerFile,
  committedOverlay,
  RemoteAnswerSchema,
  RemoteRequestSchema,
  requestFile,
  runsFolder,
  type CaptureWork,
  type RemoteAnswer,
  type RemoteRequest,
} from "./remote-request.js";

/** Folders of a run that only the run itself needs. */
const leftBehind = ["apps", "fixtures"];

async function capture(
  machine: RemoteMachine,
  { label }: RemoteRequest,
  work: CaptureWork,
  originals: string,
  folder: string,
): Promise<RemoteAnswer["result"]> {
  const { paths } = machine;
  await machine.buildApp();
  const run = await hostLevelCapture(paths, machine.host, createScratchFolder)({
    label,
    cases: work.cases,
    captures: work.captures,
    candidateExecutable: join(paths.candidateApp, adapter.executable),
    options: captureOptions({
      caseFile: join(paths.repositoryRoot, work.caseFile),
      settingsOverlay: work.hasOverlay ? join(paths.repositoryRoot, committedOverlay) : null,
      threshold: work.threshold,
      canonicalCache: work.isOriginalStored ? originals : null,
    }),
  });
  for (const row of readResults(run.runFolder).results) {
    if (!row.passed)
      machine.log(`${row.case}/${row.capture}: ${row.reason} (${row.difference})`);
  }
  const name = basename(run.runFolder);
  cpSync(run.runFolder, join(folder, runsFolder, name), {
    recursive: true,
    filter: (path) => {
      const [top] = relative(run.runFolder, path).split(/[\\/]/);
      return !leftBehind.includes(top!);
    },
  });
  return { kind: "capture", status: run.status, run: name };
}

async function tests(
  machine: RemoteMachine,
  { label }: RemoteRequest,
  { project, filter }: { readonly project: string; readonly filter: string | null },
): Promise<RemoteAnswer["result"]> {
  const { paths, host } = machine;
  const goalHost = new ProcessGoalHost(
    paths,
    host,
    hostAttemptBuild(paths, host),
    hostLevelCapture(paths, host, createScratchFolder),
  );
  const outcome = await goalHost.test({
    label,
    source: paths.repositoryRoot,
    project,
    desktop: true,
    folder: join(paths.workflowFolder, "remote-tests"),
    ...(filter === null ? {} : { filter }),
  });
  const git = processBranchGit(paths.repositoryRoot);
  const changed = git(["status", "--porcelain", "-uno"], { userSettings: true }).trim();
  if (changed === "") return { kind: "tests", outcome: structuredClone(outcome) as never };
  const failures = [`Building or running ${project} changed files of the source:\n${changed}`];
  return { kind: "tests", outcome: { passed: false, stage: "tests", failures } };
}

async function main([originals, folder]: readonly string[]): Promise<void> {
  if (originals === undefined || folder === undefined)
    throw new SetupError("Usage: answer-main.ts <folder of stored originals> <answer folder>");
  const paths = workflowPaths(projectRoot);
  const request = readDocument(join(paths.repositoryRoot, requestFile), RemoteRequestSchema);
  const target = resolve(folder);
  if (existsSync(target)) throw new SetupError(`${target} exists already.`);
  mkdirSync(target, { recursive: true });
  const machine = new RemoteMachine(paths, (line) => console.log(line));
  await machine.buildTools();
  const environment = await machine.environment("environment before");
  const { work } = request;
  const result =
    work.kind === "capture"
      ? await capture(machine, request, work, resolve(originals), target)
      : await tests(machine, request, work);
  if ((await machine.environment("environment after")) !== environment)
    throw new SetupError("The machine's environment changed during the work.");
  const answer = RemoteAnswerSchema.parse({ id: request.id, environment, result });
  writeDocument(join(target, answerFile), answer);
  console.log(`Answer: ${JSON.stringify(answer).slice(0, 2000)}`);
}

await main(process.argv.slice(2)).catch((error: unknown) => {
  const isSetup = error instanceof SetupError;
  console.error(isSetup ? `Setup error: ${error.message}` : (error as Error).stack);
  process.exitCode = 3;
});
