import { existsSync } from "node:fs";
import { join } from "node:path";
import { ShownSchema, type Shown } from "../goal/intent-schemas.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";

const path = (records: string) => join(records, "shown.json");

/** What a person sees first of a goal, as its decisions were written; null for older ones. */
export const shownFirst = (records: string): Shown | null =>
  existsSync(path(records)) ? readDocument(path(records), ShownSchema) : null;

export const keepShownFirst = (records: string, shown: Shown): void =>
  writeDocument(path(records), shown);

/** How many success criteria an intent has. */
export function criteriaOf(intent: string): number {
  const [, section] =
    /^## Success criteria[ \t]*\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(intent) ?? [];
  return [...(section ?? "").matchAll(/^\d+\. /gm)].length;
}

const from = (outside: boolean) => (outside ? " (from outside the project)" : "");

/** What a person sees first, as text. */
export function shownText({ decisions, proof }: Shown): string {
  return [
    "What was decided:",
    ...decisions.flatMap(({ decided, why, outside, instead }, at) => [
      `${at + 1}. ${decided}${from(outside)}`,
      `   Why: ${why}`,
      ...instead.map((other) => `   Not ${other.option}${from(other.outside)}: ${other.why}`),
    ]),
    "\nHow it is proven, and what keeps it once the goal is done:",
    ...proof.flatMap(({ says, proven, kept }, at) => [
      `${at + 1}. ${says}`,
      `   Proven by: ${proven}`,
      `   Kept by: ${kept}`,
    ]),
  ].join("\n");
}
