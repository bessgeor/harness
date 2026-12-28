import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { listFiles } from "../steps/fingerprint.js";

type Element = { readonly tag: string; readonly parts: string[] };

const written = ({ tag, parts }: Element) => `${tag}${[...parts].sort().join("")}</>`;

/** What a settings file says: each element with its own, whose order and layout do not count. */
function content(path: string): string {
  const bytes = readFileSync(path);
  const isWide = (bytes[0] === 0xff && bytes[1] === 0xfe) || bytes[1] === 0;
  const text = bytes
    .toString(isWide ? "utf16le" : "utf8")
    .replace(/^\ufeff/, "")
    .replace(/<\?xml[^>]*\?>|<!--[\s\S]*?-->/g, "");
  const open: Element[] = [{ tag: "", parts: [] }];
  for (const [part] of text.matchAll(/<[^>]*>|[^<]+/g)) {
    if (part.startsWith("</") && open.length > 1) {
      const element = open.pop()!;
      open.at(-1)!.parts.push(written(element));
    } else if (part.startsWith("<") && !part.startsWith("</") && !part.endsWith("/>"))
      open.push({ tag: part, parts: [] });
    else if (part.trim() !== "") open.at(-1)!.parts.push(part.replace(/\s*\/>$/, "></>"));
  }
  // An element that is never closed keeps its place.
  return open.map(written).join("\n");
}

/**
 * Why the settings a run on this machine lays over the app's own differ from those that the project
 * commits for remote runs, or null when both say the same.
 */
export function overlayDifference(here: string | null, committed: string): string | null {
  const isCommitted = existsSync(committed);
  if (here === null) return isCommitted ? "this machine uses no settings overlay" : null;
  if (!isCommitted) return "the project commits no settings overlay";
  const [left, right] = [here, committed].map((folder) => listFiles(folder, true).sort());
  if (left!.join("\n") !== right!.join("\n"))
    return "the project's settings overlay has other files than this machine's";
  const other = left!.find((file) => content(join(here, file)) !== content(join(committed, file)));
  return other === undefined ? null : `${other} of the project's settings overlay says otherwise`;
}
