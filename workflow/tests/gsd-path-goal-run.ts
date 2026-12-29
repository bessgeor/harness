import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { answerRequest, personRequest } from "../src/engine/goal-approval.js";
import type { SourceGoal } from "../src/goal/goal-file.js";
import type { GoalDocument } from "../src/goal/goal-report.js";
import { repository, scratch } from "./diagnosis-fixtures.js";
import { diagnosisHarness, FakeAgents, twoClusters } from "./diagnosis-harness.js";
import {
  FakeGoalHost,
  fixtureGoal,
  goalOptions,
  goalReply,
  type GoalReplies,
  type GoalScript,
} from "./goal-fixtures.js";
import { after, first, writes } from "./gsd-path-build.js";
import { intentReplies, leaves } from "./gsd-path-intent-replies.js";
import { planFiles } from "./gsd-path-project.js";
import { FakeRepairHost } from "./repair-fixtures.js";
import { FakeWideningHost } from "./widening-fixtures.js";

export const goalOfEngine: SourceGoal = { ...fixtureGoal, engine: "gsd-path" };
export const slice = planFiles([first, { ...after, id: "T002" }]);

/** A workflow whose goal is planned and built by GSD Path, in a repository with an origin. */
export function workflow(
  replies: GoalReplies = {},
  prepare: (project: string) => void = () => {},
  script: GoalScript = {},
) {
  const sources = repository();
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", sources, ...args], { encoding: "utf8" }).trim();
  mkdirSync(join(sources, "workflow", "goals"), { recursive: true });
  const file = join(sources, "workflow", "goals", `${goalOfEngine.name}.json`);
  writeFileSync(file, JSON.stringify(goalOfEngine));
  prepare(sources);
  git("add", "-A");
  git("commit", "-q", "-m", "clean");
  const origin = join(scratch("goal-origin-"), "origin.git");
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin]);
  git("remote", "add", "origin", origin);
  git("push", "-q", "origin", "HEAD:main");
  const agents = new FakeAgents(
    goalReply({
      ...intentReplies,
      ...writes,
      "goal-plan": (call) => {
        const { answer } = leaves(call, slice) as { answer: object };
        return { answer: { ...answer, outcome: "planned" } };
      },
      ...replies,
    }),
  );
  const run = diagnosisHarness({
    spots: twoClusters.slice(0, 1),
    retakeDrops: ["d-0000000000000100"],
    repository: sources,
    // As in a real project, whose records lie in its own folder.
    root: join(sources, "out"),
    agents,
    repair: { deadlineMinutes: 60, host: (root) => new FakeRepairHost(root) },
    widening: {
      host: (root, names) =>
        new FakeWideningHost(root, names, {
          build: ({ source }) => {
            const manager = join(source, "Core", "XmlManager.cs");
            const text = existsSync(manager) ? readFileSync(manager, "utf8") : "";
            return text.includes("unbuildable") ? 1 : 0;
          },
        }),
    },
    goal: {
      options: { ...goalOptions, file: goalOfEngine, steps: 2 },
      coverage: {
        measure: () => Promise.reject(new Error("nothing is covered here")),
        compare: () => Promise.reject(new Error("nothing is compared here")),
      },
      host: (widening, folder) => new FakeGoalHost(widening, folder, script),
    },
  });
  const records = join(run.root, "engine-goals", goalOfEngine.name);
  const threads: string[] = [];
  return {
    ...run,
    git,
    records,
    /** Runs one more thread, and returns its goal. */
    thread: async (): Promise<GoalDocument> => {
      const from = run.lines.length;
      await run.start();
      threads.push(/Thread (wf-\S+):/.exec(run.lines.slice(from).join("\n"))![1]!);
      const path = join(run.root, "threads", threads.at(-1)!, "goal.json");
      return JSON.parse(readFileSync(path, "utf8")) as GoalDocument;
    },
    kinds: () => agents.calls.splice(0).map((call) => call.kind),
    say: (goOn: boolean, said: string) =>
      answerRequest(records, personRequest(records)!.key, {
        goOn,
        said,
        at: "2026-12-28T12:00:00.000Z",
      }),
  };
}
