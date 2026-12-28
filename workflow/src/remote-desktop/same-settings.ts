import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { listFiles } from "../steps/fingerprint.js";

/** The elements of a settings file, sorted; what lies between them and their order do not count. */
function elements(path: string): string {
  const bytes = readFileSync(path);
  const isWide = (bytes[0] === 0xff && bytes[1] === 0xfe) || bytes[1] === 0;
  const text = bytes
    .toString(isWide ? "utf16le" : "utf8")
    .replace(/^\ufeff/, "")
    .replace(/<\?xml[^>]*\?>|<!--[\s\S]*?-->/g, "")
    .replace(/>\s+</g, "><")
    .trim();
  return (text.match(/<([\w.-]+)(?:\s[^>]*)?>[^<]*<\/\1>|<[^>]+>/g) ?? [text]).sort().join("\n");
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
  const other = left!.find((file) => elements(join(here, file)) !== elements(join(committed, file)));
  return other === undefined ? null : `${other} of the project's settings overlay says otherwise`;
}
