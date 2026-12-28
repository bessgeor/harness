// Runs the workflow, composed as `npm start` does, with answers in place of the Claude CLI's models.
// Its own program: the project is chosen by an environment variable when the modules load.
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { AgentJob, AgentResult } from "../src/agents/agent-job.js";
import { ClaudeAdapter } from "../src/agents/claude-adapter.js";
import { finishOutput } from "../src/agents/job-output.js";
import { composeWorkflow } from "../src/compose-workflow.js";
import { parseArguments } from "../src/options/arguments.js";
import { loadProfile } from "../src/options/profile.js";
import { projectRoot } from "../src/project-root.js";

const quiet = [
  "/** One line with how many words a text has. */",
  "export function tally(name, text) {",
  '  const words = text.split(/\\s+/).filter((word) => word !== "");',
  "  return `${name}: ${words.length}`;",
  "}",
  "",
].join("\n");
const main = [
  'import { readFileSync } from "node:fs";',
  'import { tally } from "./tally.mjs";',
  "",
  "for (const path of process.argv.slice(2)) console.log(tally(path, readFileSync(path, \"utf8\")));",
  "",
].join("\n");
const unitTest = [
  'import { equal } from "node:assert/strict";',
  'import { test } from "node:test";',
  'import { tally } from "../src/tally.mjs";',
  "",
  'test("a text without words has none", () => equal(tally("a", " \\n"), "a: 0"));',
  "",
].join("\n");

/** The first change forgets the caller, so the tool prints nothing and a test fails. */
const changes: readonly Readonly<Record<string, string>>[] = [
  { "src/tally.mjs": quiet, "test/tally.test.mjs": unitTest },
  { "src/main.mjs": main },
];

const approved = { verdict: "approve", summary: "It holds.", findings: [] };
const answers: Readonly<Record<string, (job: AgentJob<unknown>, nth: number) => unknown>> = {
  "goal-plan": () => ({
    outcome: "task",
    reason: "It is the only file that prints.",
    title: "Return the line instead of printing it",
    instructions: ["Let tally return its line and let main.mjs print it."],
    serves: ["SC1"],
    acceptance: ["tally prints nothing."],
    tests: [{ project: "all", name: "a text without words has none" }],
    files: ["src/", "test/tally.test.mjs"],
    preparatory: false,
    cases: [],
    roadmap: [],
  }),
  "goal-challenge": () => approved,
  "goal-dev": ({ workspace }, nth) => {
    for (const [path, text] of Object.entries(changes[nth - 1]!)) {
      mkdirSync(dirname(join(workspace.folder, path)), { recursive: true });
      writeFileSync(join(workspace.folder, path), text);
    }
    return { outcome: "changed", reason: "Done.", summary: "Only main.mjs prints." };
  },
  "goal-review": () => approved,
  "goal-audit": () => approved,
};

const counts = new Map<string, number>();
ClaudeAdapter.prototype.run = async <T>(job: AgentJob<T>): Promise<AgentResult<T>> => {
  const nth = (counts.get(job.kind) ?? 0) + 1;
  counts.set(job.kind, nth);
  const asked = JSON.stringify({ kind: job.kind, prompt: job.prompt });
  appendFileSync(process.env["SCRATCH_JOBS"]!, `${asked}\n`);
  const common = { usage: null, durationMs: 1, sessionId: null };
  return { ...finishOutput(job, answers[job.kind]!(job as AgentJob<unknown>, nth)), ...common };
};

const command = parseArguments(process.argv.slice(2));
if (command.kind === "help") throw new Error("There is nothing to run.");
const workflow = composeWorkflow(projectRoot, loadProfile(process.env), (line) => console.log(line));
try {
  process.exitCode = await workflow.run(command);
} finally {
  workflow.close();
}
