import { deepEqual, equal, ok, rejects } from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { BuildDriver } from "../src/engine/build-driver.js";
import { readTasks } from "../src/engine/engine-files.js";
import { beside, build, first, second, writes } from "./gsd-path-build.js";
import { file } from "./gsd-path-wave.js";

test("a harness that stops while a task is reviewed goes on there", async () => {
  const stop = new AbortController();
  let path = "";
  const run = await build([first, beside], {
    ...writes,
    "goal-review": (call, attempt) => {
      if (attempt === 1) {
        path = call.prompt.includes(second) ? second : file;
        stop.abort();
        throw new Error("stopped");
      }
      return { answer: { verdict: "approve", summary: "It holds.", findings: [] } };
    },
  });
  await rejects(run.start(stop.signal));
  const end = await run.start();
  equal(end.reason, null);
  const developed = run.agents.calls.filter(
    (call) => call.kind === "goal-dev" && call.prompt.includes(path),
  );
  equal(developed.length, 1);
});

function isAlive(pid: number): boolean {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
}

/** Ends the programs that the engine started for a task, as a restart of the computer does. */
function killCoder(project: string, task: string): void {
  const options = { cwd: project, encoding: "utf8" } as const;
  const common = execFileSync("git", ["rev-parse", "--git-common-dir"], options).trim();
  const names = readdirSync(resolve(project, common), { recursive: true, encoding: "utf8" });
  const state = names.find((name) => /attempt-1.state\.json$/.test(name) && name.includes(task))!;
  const { pid } = JSON.parse(readFileSync(resolve(project, common, state), "utf8")) as {
    pid: number;
  };
  if (process.platform !== "win32") return void process.kill(-pid, "SIGKILL");
  // It fails when one of the programs ended by itself meanwhile; what counts is the first one.
  spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"]);
  for (let waits = 0; isAlive(pid); waits++) {
    ok(waits < 50, `the program ${pid} still runs`);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
  }
}

for (const [name, tasks] of [
  ["alone", [first]],
  ["beside another", [first, beside]],
] as const)
  test(`a task whose command was killed starts again and lands: ${name}`, async () => {
    let project = "";
    let kills = 0;
    const run = await build(tasks, {
      "goal-dev": (call, attempt) => {
        if (call.prompt.includes(file) && kills++ === 0) {
          killCoder(project, "T001");
          // The job runs until the harness sees that nobody waits for the task any more.
          return { hang: true };
        }
        return writes["goal-dev"]!(call, attempt);
      },
    });
    project = run.project;
    const end = await run.start();
    equal(end.reason, null);
    ok(run.lines.some((line) => line.startsWith("Task T001 was stopped and starts again")));
    equal(
      readTasks(run.project).every((task) => task.status === "done"),
      true,
    );
  });

test("a task whose folder was made before a stop, but never recorded, starts again", async () => {
  const run = await build([first, beside]);
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd: run.project, encoding: "utf8" }).trim();
  const base = git("rev-parse", "HEAD");
  const act = async (action: string, folder: string, ...more: string[]) => {
    const given = [action, "--repo", folder, "--base", base, "--task-id", "T001", ...more];
    const { stdout } = await run.engine.run("isolation", given, run.project);
    return JSON.parse(stdout) as { worktree: string; task_branch: string };
  };
  const made = await act("isolate-task", run.project, "--round-size", "2");
  const task = ["--agent", "build_t001", "--task-file", ".project/tasks/T001-write.md"];
  await act("activate-task", made.worktree, ...task, "--task-branch", made.task_branch);
  const records = resolve(run.project, git("rev-parse", "--git-common-dir"), "gsd-path/dispatch");
  rmSync(records, { recursive: true });
  equal((await run.start()).reason, null);
  ok(run.lines.includes("Task T001 had a folder but was never started, so it starts again."));
  equal(run.lines.filter((line) => line.includes("was never started")).length, 1);
});

test("a check that could not run leaves the build where it is", async () => {
  const run = await build([first], writes, { savesStatus: () => 2 });
  const end = await run.start();
  deepEqual([end.built, end.executionFailure], [null, true]);
  run.host.script = {};
  const jobs = run.kinds().length;
  equal((await run.start()).reason, null);
  equal(run.kinds().length, jobs);
});

test("a round that met a state file while it was replaced is done again, any other failure not", async () => {
  const clash =
    "PermissionError: [Errno 13] Permission denied: 'C:\\\\T001\\\\attempt-1\\\\exit.json'\r\n";
  const failures = [clash, clash];
  let runs = 0;
  const engine = {
    variables: {},
    run: async () => {
      runs++;
      const stderr = failures.shift();
      return stderr === undefined
        ? { status: 0, stdout: JSON.stringify({ status: "done" }), stderr: "" }
        : { status: 1, stdout: "", stderr };
    },
  };
  const round = () =>
    new BuildDriver(engine, ".", 1).round(1, "build", 2, new AbortController().signal);
  equal((await round()).status, "done");
  equal(runs, 3);
  failures.push("KeyError: 'wave'");
  await rejects(round(), /KeyError/);
  equal(runs, 4);
  failures.push(...Array<string>(9).fill(clash));
  await rejects(round(), /PermissionError/);
  equal(runs, 9);
});
