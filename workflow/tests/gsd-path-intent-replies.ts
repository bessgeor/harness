import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { JobCall, Reply } from "./diagnosis-harness.js";
import type { GoalReplies } from "./goal-fixtures.js";
import { decidedFiles } from "./gsd-path-project.js";

export const intentFile = ".project/intent/INTENT.md";
export const decisionsFile = ".project/research/SYNTHESIS.md";
export const mapFile = ".project/research/evidence-codebase.md";
export const auditFile = ".project/research/DOCS-AUDIT.md";
export const evidence = (dimension: string) => `.project/research/evidence-${dimension}.md`;

export const open = "Which `reader` keeps the order?";
export const plain = decidedFiles[intentFile]!;
export const intent = plain.replace(
  "## Open questions\n\n- None",
  `## Open questions\n\n- [RESEARCH] ${open}`,
);
const map = "# Evidence — codebase\n\nRepo root: /copy\n\n## Map\n\n- **Stack**: C#\n";

/** An audit that finds nothing to test in the documents of the prompt's inventory. */
export const audit = ({ prompt }: JobCall) => {
  const listed = prompt
    .split("one path a line:\n")[1]!
    .split("\n\n")[0]!
    .split("\n")
    .filter(Boolean);
  const none = ["verified", "stale", "aspirational", "unverifiable"];
  return `# Docs Audit

Repo root: /copy
Audited: 2026-12-27
Audited HEAD: ${/Audited HEAD: (\S+)/.exec(prompt)![1]}
Alignment mode: no

## Summary

| Verdict | Count |
|---------|-------|
${none.map((verdict) => `| ${verdict} | 0 |`).join("\n")}
| descriptive docs (no testable claims) | ${listed.length} |

## Descriptive docs

${listed.map((path) => `- ${path}`).join("\n")}

## User rulings

| Queue # | Ruling | User's words | Planned |
|---------|--------|--------------|---------|

## Remediation queue
`;
};

export const found = (
  dimension: string,
  answer = "The streaming one.",
) => `# Evidence — ${dimension}

Dimension: ${dimension}
Questions assigned: ${open}

## Finding: It streams

- **Claim**: The streaming reader keeps the order.
- **Source**: https://example.invalid/reader
- **Confidence**: high
- **Why it matters here**: SC1 needs the order.

## Assigned questions — answers

- ${open} → ${answer}
`;

/** Leaves these files behind and answers. */
export function leaves(
  call: JobCall,
  files: Readonly<Record<string, string>>,
  more: object = {},
): Reply {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(call.workspace.folder, path)), { recursive: true });
    writeFileSync(join(call.workspace.folder, path), text);
  }
  return { answer: { outcome: "written", summary: "Done.", ...more } };
}
export const wrote = (research: string[][] = []) => ({ questions: [], research });

/** The jobs that take a goal from its text to its decisions. */
export const intentReplies: GoalReplies = {
  "goal-inspect": (call) =>
    call.prompt.includes("frozen inventory")
      ? leaves(call, { [auditFile]: audit(call) })
      : leaves(call, { [mapFile]: map }),
  "goal-define": (call) => leaves(call, { [intentFile]: intent }, wrote([["stack", "pitfalls"]])),
  "goal-research": (call) => {
    const dimension = /one dimension for this goal: (\w+)/.exec(call.prompt)![1]!;
    return leaves(call, { [evidence(dimension)]: found(dimension) });
  },
  "goal-decide": (call) =>
    leaves(call, { [decisionsFile]: decidedFiles[decisionsFile]!, [intentFile]: plain }, wrote()),
};
