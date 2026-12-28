const tag = "[RESEARCH] ";
const assigned = "Questions assigned:";
const answers = "## Assigned questions — answers";

/**
 * A job's evidence with the lines that the harness knows better: which questions it answers, and
 * those questions without the tag that only the intent has. What the job found is left alone.
 */
export function inForm(text: string, questions: readonly string[]): string {
  const line = `${assigned} ${questions.join("; ") || "none"}`;
  const lines = text
    .split(/\r?\n/)
    .map((item) => (item.startsWith(`- ${tag}`) ? `- ${item.slice(tag.length + 2)}` : item));
  const at = lines.findIndex((item) => item.startsWith(assigned));
  const dimension = lines.findIndex((item) => item.startsWith("Dimension:"));
  if (at >= 0) lines[at] = line;
  else if (dimension >= 0) lines.splice(dimension + 1, 0, line);
  return lines.join("\n");
}

/** Evidence that says nothing and passes GSD Path's check, to check the other files beside it. */
export const blankEvidence = (dimension: string, questions: readonly string[]): string =>
  [
    `# Evidence — ${dimension}`,
    "",
    `Dimension: ${dimension}`,
    `${assigned} ${questions.join("; ") || "none"}`,
    "",
    "## Finding: Blank",
    "",
    "- **Claim**: Blank",
    "- **Source**: Blank",
    "- **Confidence**: low",
    "- **Why it matters here**: Blank",
    "",
    answers,
    "",
    ...(questions.length === 0 ? ["- none"] : questions.map((question) => `- ${question} → Blank`)),
    "",
  ].join("\n");
