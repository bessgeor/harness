import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { outputMark, resultsMark, type ProjectCommands } from "../adapter.js";
import { runProgram } from "../blocks/run-block.js";
import type { ProcessHostRunner } from "../host/host-runner.js";
import { SetupError } from "../host/setup-error.js";
import type { WorkflowPaths } from "../paths.js";
import type { AttemptBuild } from "../repair/attempt-host.js";
import {
  ProcessGoalHost,
  testRounds,
  type StepPlace,
  type TestOutcome,
  type TestRequest,
} from "./goal-host.js";
import { readJUnit } from "./junit-report.js";

type Pool = Pick<ProcessHostRunner, "inCpuPool">;

const filled = (command: readonly string[], mark: string, path: string) =>
  command.map((part) => part.replaceAll(mark, path));

/** Builds a project's source with its own command, into `bin/` of the output folder. */
export function projectBuild({ build, minutes }: ProjectCommands, pool: Pool): AttemptBuild {
  return async ({ label, source, output, log, signal }) => {
    const app = join(output, "bin");
    mkdirSync(app, { recursive: true });
    if (build === undefined) return 0;
    const command = filled(build, outputMark, app);
    const program = { title: "The project's build", command, folder: source, minutes };
    const status = await pool.inCpuPool(label, signal, () => runProgram(program, log, { signal }));
    if (status === null) appendFileSync(log, `\nerror: stopped after ${minutes} minutes\n`);
    return status === 0 ? 0 : 1;
  };
}

/** At most this many failed tests, and characters of what one says or a run prints, are shown. */
const shownFailures = 20;
const shownText = 1500;

/** One run of a test command: its counts and names, and what failed by name. */
type Round = {
  readonly tests: number;
  readonly skipped: number;
  readonly names: readonly string[];
  readonly failed: ReadonlyMap<string, string>;
};

/** The goal's work in a project without an original: its own commands on this machine. */
export class ProjectGoalHost extends ProcessGoalHost {
  constructor(
    paths: WorkflowPaths,
    private readonly pool: ProcessHostRunner,
    private readonly commands: ProjectCommands,
    capture: ProcessGoalHost["capture"],
  ) {
    super(paths, pool, projectBuild(commands, pool), capture);
  }

  /** There is no window to show, so no desktop to look for. */
  override place(): Promise<StepPlace> {
    return Promise.resolve("here");
  }

  override async test(request: TestRequest): Promise<TestOutcome> {
    const command = this.commands.tests[request.project];
    if (command === undefined)
      throw new SetupError(`The project has no test command '${request.project}'.`);
    mkdirSync(request.folder, { recursive: true });
    // Something else may disturb a run, so one clean run of a few is enough, and what fails in
    // every run is the change's doing.
    const rounds: Round[] = [];
    let shown: [string, string][] = [];
    for (let round = 1; round <= testRounds; round++) {
      const ran = await this.round(request, command, round);
      const { tests, skipped, names, failed } = ran;
      if (failed.size === 0) return { passed: true, tests, skipped, names };
      rounds.push(ran);
      const always = [...failed].filter(([test]) => rounds.every((run) => run.failed.has(test)));
      shown = always.length > 0 ? always : [...failed];
      if (round > 1 && always.length > 0) break;
    }
    const more = shown.length > shownFailures ? [`and ${shown.length - shownFailures} more`] : [];
    const failures = shown
      .slice(0, shownFailures)
      .map(([test, said]) => `${test}: ${said.slice(0, shownText)}`);
    const names = shown.map(([test]) => test);
    return { passed: false, stage: "tests", names, failures: [...failures, ...more] };
  }

  private async round(
    { label, project, folder, source, signal }: TestRequest,
    command: readonly string[],
    round: number,
  ): Promise<Round> {
    const { minutes } = this.commands;
    const results = join(folder, `${project}-${round}.xml`);
    const log = join(folder, `${project}-${round}.log`);
    rmSync(results, { force: true });
    const program = {
      title: `The project's test command '${project}'`,
      command: filled(command, resultsMark, results),
      folder: source,
      minutes,
    };
    const options = signal === undefined ? {} : { signal };
    const status = await this.pool.inCpuPool(label, signal, () =>
      runProgram(program, log, options),
    );
    const report = existsSync(results) ? await readJUnit(readFileSync(results, "utf8")) : null;
    const { tests, skipped, passed } = report ?? { tests: 0, skipped: 0, passed: [] };
    const failed = new Map(report?.failed);
    const printed = `Its output ends with:\n${readFileSync(log, "utf8").trim().slice(-shownText)}`;
    if (status === null) failed.set(project, `stopped after ${minutes} minutes. ${printed}`);
    else if (report === null)
      failed.set(project, `it wrote no JUnit report (status ${status}). ${printed}`);
    else if (tests === 0) failed.set(project, `no test ran (status ${status}). ${printed}`);
    else if (status !== 0 && failed.size === 0)
      failed.set(project, `it ended with status ${status}, and no test failed. ${printed}`);
    return { tests, skipped, names: passed, failed };
  }
}
