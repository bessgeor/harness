import { equal } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { allProven, changed } from "./goal-fixtures.js";
import type { ProofAudit } from "../src/goal/approved-proof.js";
import { beside, first, second, third } from "./gsd-path-build.js";
import { leaves } from "./gsd-path-intent-replies.js";
import { planFiles } from "./gsd-path-project.js";
import { workflow } from "./gsd-path-goal-run.js";
import { file, good } from "./gsd-path-wave.js";

const fourth = "Core/Fourth.cs";
const slices = [
  planFiles([first, beside]),
  planFiles([
    { ...beside, id: "T001", files: [third] },
    { ...beside, files: [fourth] },
  ]),
];

/** The tasks that GSD Path recorded for the folder on `branch`, with where each was built. */
function recorded(git: (...args: string[]) => string, repository: string, branch: string) {
  const common = join(repository, git("rev-parse", "--git-common-dir"));
  const folder = join(common, "gsd-path", "dispatch", branch.replace("/", "-"));
  if (!existsSync(folder)) return [];
  const names = readdirSync(folder, { recursive: true, encoding: "utf8" });
  return names
    .filter((name) => /T\d+.attempt-\d+.state\.json$/.test(name))
    .map((name) => JSON.parse(readFileSync(join(folder, name), "utf8")) as Record<string, string>)
    .map(({ task_id, mode, outcome }) => `${task_id} ${mode} ${outcome}`)
    .sort();
}

test("a goal is defined and built in one repository, with tasks side by side in every slice", async () => {
  let planned = 0;
  let audits = 0;
  const run = workflow({
    "goal-plan": (call) => {
      const { answer } = leaves(call, slices[planned++]!) as { answer: object };
      return { answer: { ...answer, outcome: "planned" } };
    },
    "goal-dev": (call, attempt) => {
      for (const path of [second, third, fourth])
        if (call.prompt.includes(path))
          return changed({ [path]: `class C${attempt} { }\r\n` })(call);
      return changed({ [file]: good })(call);
    },
    "goal-audit": ({ prompt }) => {
      const proven = allProven(prompt) as ProofAudit;
      if (++audits > 1) return { answer: proven };
      const criteria = proven.criteria.map((item) => ({ ...item, holds: false, shown: "No." }));
      return { answer: { verdict: "revise", summary: "Not yet.", findings: ["No."], criteria } };
    },
  });
  // The folder of an earlier goal, which stays in the repository.
  const aside = join(run.root, "set-aside");
  run.git("worktree", "add", "-q", "-b", "gsd-path/M001", aside);
  await run.thread();
  run.say(true, "Go on.");
  const goal = await run.thread();
  equal(goal.status, "met", run.lines.join("\n"));
  const both = ["T001 parallel landed", "T002 parallel landed"];
  const of = (branch: string) => recorded(run.git, run.sourceRepository, branch).join("; ");
  // M001 is the earlier goal's folder and M002 the goal's own, in which nothing is built.
  equal(of("gsd-path/M001") + of("gsd-path/M002"), "");
  equal(of("gsd-path/M003"), both.join("; "));
  equal(of("gsd-path/M004"), both.join("; "));
  for (const path of [second, third, fourth])
    equal(existsSync(join(run.sourceRepository, path)), true);
});
