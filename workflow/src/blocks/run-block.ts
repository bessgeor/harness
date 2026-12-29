import { spawn } from "node:child_process";
import {
  closeSync, copyFileSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, statSync,
  writeFileSync,
} from "node:fs";
import { basename, join, resolve, sep } from "node:path";
import { keylessEnvironment } from "../agents/child-environment.js";
import { resolveExecutable } from "../agents/executable.js";
import { killTree } from "../host/host-runner.js";
import { SetupError } from "../host/setup-error.js";
import { readDocument } from "../steps/read-document.js";
import type { ProgramBlock } from "./block-lists.js";
import { brokenLine, brokenRuns, writeBrokenRun } from "./broken-run.js";
import {
  BlockAnswerSchema, BlockRequestSchema, type BlockAnswer, type BlockRequest,
} from "./envelope.js";

export type BlockWork = Omit<BlockRequest, "schemaVersion" | "block" | "folders"> & {
  readonly folders: Omit<BlockRequest["folders"], "proof">;
};

export type RunBlockOptions = {
  readonly signal?: AbortSignal;
  readonly environment?: NodeJS.ProcessEnv;
};

/** The first folder of this name in `parent` that no earlier run of a block has. */
export function freshFolder(parent: string, name: string): string {
  for (let run = 1; ; run++) {
    const folder = join(parent, `${name}-${run}`);
    if (!existsSync(folder)) return folder;
  }
}

/** The last lines a block printed, for the message on its failure. */
const said = (log: string) => readFileSync(log, "utf8").trim().slice(-2000);

/** A program that the harness starts for a project, with what messages call it. */
export type ProjectProgram = {
  readonly title: string;
  readonly command: readonly string[];
  /** Where it starts, and where a path in its command begins. */
  readonly folder: string;
  readonly minutes: number;
};

function programOf(
  { command, folder }: Pick<ProjectProgram, "command" | "folder">,
  environment: NodeJS.ProcessEnv,
): string {
  const named = command[0]!;
  if (named === "node") return process.execPath;
  if (named.includes("/")) return resolve(folder, named);
  const found = resolveExecutable(named, environment);
  if ("problem" in found) throw new SetupError(found.problem);
  return found.path;
}

/**
 * Starts a program without a shell and without the harness's keys, its output in the file `log`.
 * Ends with its status, or null when it was stopped at its time limit.
 */
export function runProgram(
  given: ProjectProgram,
  log: string,
  options: RunBlockOptions,
): Promise<number | null> {
  const { title, command, folder, minutes } = given;
  const stopped = `${title} was stopped because the run was stopped.`;
  if (options.signal?.aborted) return Promise.reject(new SetupError(stopped));
  const environment = keylessEnvironment(options.environment ?? process.env);
  const program = programOf(given, environment);
  const output = openSync(log, "w");
  return new Promise<number | null>((done, reject) => {
    // Its output goes to a file: a process it leaves behind could hold a pipe open for ever.
    const child = spawn(program, command.slice(1), {
      cwd: folder,
      env: environment,
      stdio: ["ignore", output, output],
      windowsHide: true,
    });
    let isLate = false;
    const timer = setTimeout(() => {
      isLate = true;
      killTree(child);
    }, minutes * 60_000);
    const stop = () => killTree(child);
    options.signal?.addEventListener("abort", stop, { once: true });
    const ended = () => {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", stop);
    };
    child.on("error", (error) => {
      ended();
      reject(new SetupError(`${title} cannot start ${program}: ${error.message}`));
    });
    child.on("exit", (status, signal) => {
      ended();
      if (options.signal?.aborted) reject(new SetupError(stopped));
      else if (isLate) done(null);
      else if (status === null) reject(new SetupError(`${title} ended from ${signal}.`));
      else done(status);
    });
  }).finally(() => closeSync(output));
}

function requireProof(block: ProgramBlock, answer: BlockAnswer, proof: string): void {
  const root = realpathSync(proof) + sep;
  for (const file of answer.proof) {
    const path = join(proof, file);
    if (!existsSync(path) || !statSync(path).isFile() || !realpathSync(path).startsWith(root))
      throw new SetupError(`The block '${block.name}' names the proof ${file}, not in ${proof}.`);
  }
}

/**
 * Starts a block as a program of its own and returns its answer. `folder` must not exist yet; it
 * keeps the request, the answer, what the block printed (`output.log`) and its `proof/`. The block
 * gets the paths of the request and of the answer it has to write as its last two arguments, and
 * ends with status 0 once it has answered, also when the answer is `failed`. Anything else, such
 * as another status, no answer or one that breaks the contract, is a setup error: a block that
 * broke has judged nothing. What a project's own block broke on is kept, for its repair.
 */
export async function runBlock(
  block: ProgramBlock,
  work: BlockWork,
  folder: string,
  options: RunBlockOptions = {},
): Promise<BlockAnswer> {
  if (!block.places.includes(work.place))
    throw new SetupError(`The block '${block.name}' is not one for ${work.place}.`);
  if (existsSync(folder)) throw new SetupError(`${folder} holds an earlier run of a block.`);
  const proof = join(folder, "proof");
  const request = BlockRequestSchema.parse({
    ...work, schemaVersion: 1, block: block.name, folders: { ...work.folders, proof },
  });
  mkdirSync(proof, { recursive: true });
  const requestFile = join(folder, "request.json");
  const answerFile = join(folder, "answer.json");
  const log = join(folder, "output.log");
  writeFileSync(requestFile, `${JSON.stringify(request, null, 2)}\n`);

  const program = {
    title: `The block '${block.name}'`,
    command: [...block.command, requestFile, answerFile],
    folder: block.folder,
    minutes: block.minutes,
  };
  const status = await runProgram(program, log, options);
  try {
    return judged(block, status, folder);
  } catch (error) {
    if (block.home !== "project" || !(error instanceof SetupError)) throw error;
    // The folder of the run and the checkout it worked on may be gone when somebody looks.
    const kept = freshFolder(brokenRuns(work.folders.project), block.name);
    mkdirSync(kept, { recursive: true });
    for (const path of [requestFile, answerFile, log])
      if (existsSync(path)) copyFileSync(path, join(kept, basename(path)));
    writeBrokenRun(kept, block.name, work.folders, error.message);
    throw new SetupError(`${error.message}\n${brokenLine(block.name, kept)}`);
  }
}

/** The answer of a block that ended; one that broke is a setup error. */
function judged(block: ProgramBlock, status: number | null, folder: string): BlockAnswer {
  const answerFile = join(folder, "answer.json");
  const log = join(folder, "output.log");
  if (status === null)
    throw new SetupError(
      `The block '${block.name}' was stopped after ${block.minutes} minutes: ${said(log)}`,
    );
  if (status !== 0)
    throw new SetupError(`The block '${block.name}' ended with status ${status}: ${said(log)}`);
  if (!existsSync(answerFile))
    throw new SetupError(`The block '${block.name}' wrote no answer: ${said(log)}`);
  const answer = readDocument(answerFile, BlockAnswerSchema);
  requireProof(block, answer, join(folder, "proof"));
  return answer;
}
