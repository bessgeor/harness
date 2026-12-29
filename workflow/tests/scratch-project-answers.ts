// Puts answers in the place of the Claude CLI's models, for a program that works on the scratch
// project. It writes what each job was asked to the file that SCRATCH_JOBS names.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { AgentJob, AgentResult } from "../src/agents/agent-job.js";
import { ClaudeAdapter } from "../src/agents/claude-adapter.js";
import { finishOutput } from "../src/agents/job-output.js";
import type { JobCall } from "./diagnosis-harness.js";
import { allProven, changed, type GoalReplies } from "./goal-fixtures.js";
import { guardsFor, intentReplies, leaves, looksForGuards } from "./gsd-path-intent-replies.js";
import { planFiles } from "./gsd-path-project.js";
import { standInForGitHub } from "./stand-in-github.js";

const github = process.env["SCRATCH_GITHUB"];
if (github !== undefined)
  standInForGitHub({ folder: github, isPersonMerging: process.env["SCRATCH_PERSON"] === "merges" });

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

/** The block reads what lies in a folder below `src/`, too, on which it breaks as it is. */
const block = "workflow/blocks/printing-lines.mjs";
const listed = "readdirSync(join(folders.work, folder))";
const listedFiles = [
  "readdirSync(join(folders.work, folder), { recursive: true, withFileTypes: true })",
  '  .filter((entry) => entry.isFile() && entry.name.endsWith(".mjs"))',
  "  .map((entry) => entry.name)",
].join("\n");
const blockPlan = {
  outcome: "repair",
  cause: "The block reads every entry of src/ as a file, also a folder.",
  reason: "What it printed names a folder.",
  title: "Measure only the files of the source",
  instructions: ["List the files of the folder alone."],
  effect: "neutral",
};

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
  "self-plan": () => blockPlan,
  "self-dev": ({ workspace }) => {
    const path = join(workspace.folder, block);
    writeFileSync(path, readFileSync(path, "utf8").replace(listed, listedFiles));
    return { outcome: "changed", reason: "As planned.", summary: "The block lists files only." };
  },
  "self-review": () => approved,
  "goal-audit": ({ prompt }) =>
    allProven(prompt, [{ project: "all", name: "a text without words has none" }]),
};

const words = [
  "/** How many words a text has. */",
  "export const words = (text) => text.split(/\\s+/).filter((word) => word !== \"\").length;",
  "",
].join("\n");
const wordsTest = [
  'import { equal } from "node:assert/strict";',
  'import { test } from "node:test";',
  'import { words } from "../src/words.mjs";',
  "",
  'test("words are counted", () => equal(words("one two"), 2));',
  "",
].join("\n");
const planned = planFiles([
  {
    id: "T001",
    files: ["src/words.mjs", "test/words.test.mjs"],
    own: { tests: ["all#words are counted"], cases: [], preparatory: "true" },
  },
  {
    id: "T002",
    wave: 2,
    deps: ["T001"],
    files: ["src/tally.mjs", "src/main.mjs", "test/tally.test.mjs"],
    own: { tests: ["all#a text without words has none"], cases: [], preparatory: "false" },
  },
]);

const counting = ' tally(path, readFileSync(path, "utf8"));';
const harm = (says: string, file: string, old: string, text: string) => ({
  says,
  edits: [{ file, old, new: text }],
});

/** Two harms that show nothing about the guard, which the harness has to see, and then a real one. */
const harmFor = (prompt: string) => {
  if (prompt.includes("still passes with the harm"))
    return harm("The tool prints nothing.", "src/main.mjs", counting, " void path;");
  if (prompt.includes("no source folder of the app")) {
    const fails = `${counting}\nif (process.argv.length < 3) process.exit(1);`;
    return harm("The tool fails without a file.", "src/main.mjs", counting, fails);
  }
  return harm("Its test looks for nothing.", "test/main.test.mjs", "ran.stdout", '"a.txt: 3\\n"');
};

/** What the jobs answer when GSD Path takes the goal from its text to the plan and builds it. */
const engineAnswers = (call: JobCall, nth: number): unknown => {
  if (call.kind === "goal-plan") {
    const { answer } = leaves(call, planned) as { answer: object };
    return { ...answer, outcome: "planned" };
  }
  if (call.kind === "goal-dev") {
    const isFirst = call.prompt.includes("# T001");
    const files = isFirst
      ? { "src/words.mjs": words, "test/words.test.mjs": wordsTest }
      : { ...changes[0], ...changes[1] };
    const { answer } = changed(files)(call) as { answer: object };
    return { ...answer, askedTests: [{ project: "all", name: "the tool prints the words of each file" }] };
  }
  if (looksForGuards(call)) {
    const guards = [
      {
        area: "src/",
        name: "prints",
        about: "The tool prints a line for each file.",
        why: "Printing moves.",
        count: null,
        test: { project: "all", name: "the tool prints the words of each file" },
        taken: "task",
        harm: harmFor(call.prompt),
      },
    ];
    return (guardsFor(call, guards) as { answer: unknown }).answer;
  }
  const reply = intentReplies[call.kind as keyof GoalReplies];
  if (reply === undefined) return answers[call.kind]!(call as unknown as AgentJob<unknown>, nth);
  return (reply(call, nth) as { answer: unknown }).answer;
};

const counts = new Map<string, number>();
const answer = (job: AgentJob<unknown>, nth: number) =>
  process.env["SCRATCH_ENGINE"] === undefined
    ? answers[job.kind]!(job, nth)
    : engineAnswers(job as unknown as JobCall, nth);
ClaudeAdapter.prototype.run = async <T>(job: AgentJob<T>): Promise<AgentResult<T>> => {
  const nth = (counts.get(job.kind) ?? 0) + 1;
  counts.set(job.kind, nth);
  const asked = JSON.stringify({ kind: job.kind, prompt: job.prompt });
  appendFileSync(process.env["SCRATCH_JOBS"]!, `${asked}\n`);
  const common = { usage: null, durationMs: 1, sessionId: null };
  return { ...finishOutput(job, answer(job as AgentJob<unknown>, nth)), ...common };
};
