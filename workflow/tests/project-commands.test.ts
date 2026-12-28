import { deepEqual, equal, match, rejects } from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { ProjectCommands } from "../src/adapter.js";
import { ProjectGoalHost } from "../src/goal/project-commands.js";
import type { ProcessHostRunner } from "../src/host/host-runner.js";
import { SetupError } from "../src/host/setup-error.js";
import { workflowPaths } from "../src/paths.js";
import { scratch } from "./diagnosis-fixtures.js";

const { signal } = new AbortController();
const never = () => Promise.reject(new Error("nothing is captured"));

/**
 * A host over a source whose one command is `program`. It has `path`, the file it was asked for,
 * `run`, which counts its runs from 1, and `report`, which writes a report of these tests.
 */
function hosted(program: string, change: Partial<ProjectCommands> = {}) {
  const source = scratch("project-commands-");
  const text = `
    import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
    const path = process.argv[2];
    appendFileSync("runs", "x");
    const run = readFileSync("runs", "utf8").length;
    const report = (...tests) => writeFileSync(path, "<testsuites>" + tests.map((given) => {
      const [name, state] = given.split(":");
      return '<testcase name="' + name + '">' + (state ? "<" + state + "/>" : "") + "</testcase>";
    }).join("") + "</testsuites>");
    ${program}`;
  writeFileSync(join(source, "command.mjs"), text);
  const commands: ProjectCommands = {
    build: ["node", "command.mjs", "{output}"],
    tests: { all: ["node", "command.mjs", "{results}"] },
    minutes: 1,
    ...change,
  };
  const labels: string[] = [];
  const pool = {
    inCpuPool: (label: string, _signal: unknown, work: () => Promise<unknown>) => {
      labels.push(label);
      return work();
    },
  } as unknown as ProcessHostRunner;
  const host = new ProjectGoalHost(workflowPaths(source), pool, commands, never);
  const folder = join(source, "tests");
  const run = (project = "all", stop = signal) =>
    host.test({ label: "goal tests", project, desktop: false, folder, source, signal: stop });
  const runs = () => readFileSync(join(source, "runs"), "utf8").length;
  return { source, host, run, runs, labels };
}

test("a build writes into its folder, and its status and output are kept", async () => {
  const built = async (program: string, change: Partial<ProjectCommands> = {}) => {
    const { source, host } = hosted(program, change);
    const output = join(source, "built");
    mkdirSync(output);
    const log = join(output, "build.log");
    const status = await host.build({ label: "build", source, output, log, signal });
    return { status, output, log: existsSync(log) ? readFileSync(log, "utf8") : null };
  };
  const good = await built('writeFileSync(path + "/tool", "built"); console.log("done");');
  deepEqual([good.status, good.log], [0, "done\n"]);
  equal(readFileSync(join(good.output, "bin", "tool"), "utf8"), "built");
  const bad = await built('console.error("no such name"); process.exitCode = 7;');
  deepEqual([bad.status, bad.log], [1, "no such name\n"]);
  const late = await built("setInterval(() => {}, 1000);", { minutes: 0.01 });
  equal(late.status, 1);
  match(late.log!, /error: stopped after 0\.01 minutes/);
  // Without a command there is nothing to build, and the folder is there all the same.
  const { source } = hosted("");
  const host = new ProjectGoalHost(
    workflowPaths(source), {} as ProcessHostRunner, { tests: {}, minutes: 1 }, never,
  );
  const log = join(source, "log");
  equal(await host.build({ label: "build", source, output: source, log, signal }), 0);
  equal(existsSync(join(source, "bin")), true);
});

test("tests that pass are counted and named from the report", async () => {
  const { run, runs, labels } = hosted('report("loads", "saves", "prints:skipped");');
  deepEqual(await run(), { passed: true, tests: 2, skipped: 1, names: ["loads", "saves"] });
  deepEqual([runs(), labels], [1, ["goal tests"]]);
});

test("a test that fails twice is the change's doing, one that passes again is not", async () => {
  const broken = hosted('report("loads", "saves:failure"); process.exitCode = 1;');
  const outcome = await broken.run();
  if (outcome.passed) throw new Error("the tests passed");
  deepEqual([outcome.stage, outcome.names], ["tests", ["saves"]]);
  equal(broken.runs(), 2);
  const disturbed = hosted(
    'report(run === 1 ? "loads:failure" : "loads"); process.exitCode = run === 1 ? 1 : 0;',
  );
  equal((await disturbed.run()).passed, true);
  // Each run fails somewhere else: none is clean, so none counts as passed.
  const shaky = hosted('report(...["a", "b", "c"].map((name, at) => name + (at === run - 1 ? ":failure" : "")));');
  equal((await shaky.run()).passed, false);
  equal(shaky.runs(), 3);
});

test("a run that shows no tests is no pass, whatever its status", async () => {
  const failures = async (program: string, change: Partial<ProjectCommands> = {}) => {
    const outcome = await hosted(program, change).run();
    if (outcome.passed) throw new Error(`passed: ${program}`);
    return outcome.failures.join("\n");
  };
  match(await failures('console.log("all fine");'), /wrote no JUnit report \(status 0\)[^]*all fine/);
  match(await failures('writeFileSync(path, "ok");'), /wrote no JUnit report/);
  match(await failures("report();"), /no test ran/);
  match(await failures('report("loads:skipped");'), /no test ran/);
  match(await failures('report("loads"); process.exitCode = 3;'), /ended with status 3, and no test/);
  match(
    await failures('report("loads"); setInterval(() => {}, 1000);', { minutes: 0.01 }),
    /stopped after 0\.01 minutes/,
  );
});

test("an old report is not taken for that of a run that wrote none", async () => {
  const { run } = hosted('if (run === 1) report("loads");');
  equal((await run()).passed, true);
  equal((await run()).passed, false);
});

test("a command the project has not, or that cannot start, is a setup error", async () => {
  await rejects(hosted("").run("other"), (error) => error instanceof SetupError && /'other'/.test(error.message));
  const missing = hosted("", { tests: { all: ["./no-such-program", "{results}"] } });
  await rejects(missing.run(), (error) => error instanceof SetupError && /cannot start/.test(error.message));
  const stopped = hosted("setInterval(() => {}, 1000);");
  await rejects(stopped.run("all", AbortSignal.timeout(300)), /was stopped because the run was stopped/);
});
