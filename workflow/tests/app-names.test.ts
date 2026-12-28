import { deepStrictEqual, ok } from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { originalApp } from "../src/adapter.js";

const adapter = originalApp();
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
/** The folders whose code names no app: the workflow and the tools that run and compare any two. */
const scanned = ["workflow/src", "parity/src"];

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What names the app: the adapter's names for it and its parts, and words of its game. */
const names: readonly RegExp[] = [
  ...[
    adapter.app.shortName,
    adapter.app.name,
    adapter.name,
    adapter.localDataFolder,
    adapter.originalSha256,
    adapter.registryOptions.key,
  ].map((name) => new RegExp(escaped(name), "i")),
  // A folder's name can be a word of its own, so it counts only as a path or a whole text.
  ...adapter.compiledFolders.map(
    (folder) => new RegExp(`\\b${escaped(folder)}[/\\\\]|["'\`]${escaped(folder)}["'\`]`),
  ),
  ...[...adapter.inputFolders, adapter.libraryProject].map((path) => new RegExp(escaped(path))),
  ...[...Object.values(adapter.forms), ...adapter.outsideWindows].map(
    (type) => new RegExp(`\\b${escaped(type)}\\b`),
  ),
  // The app's forms are all called so, also those the adapter does not name.
  /\bfrm[A-Z]\w*/,
  new RegExp(`\\b${escaped(adapter.languageCall.receiver.split(".")[0]!)}\\b`),
  /shadowrun|karma|nuyen|metatype|technomancer|metamagic|resonance|initiation/i,
];

/** The app's own call by its method alone. C# has methods of that name, so there its class tells. */
const languageMethod = new RegExp(`\\b${escaped(adapter.languageCall.method)}\\b`);

/**
 * What only this app has, in general words: its file holds a character, and it has a career mode.
 * The workflow says `documentName` instead.
 */
const concepts: readonly RegExp[] = [/career/i, /character/i];

/**
 * The case file's list of files, the capture runner's folders and the levels and measures in records that
 * exist. They change together with the capture tool, since every case is then taken again.
 */
const inFormats: readonly RegExp[] = [
  /"character"|\bcase "character"|\bcharacterFile\b/g,
  /\bcharacters\.json\b|"characters"|\bcharacters\b(?=:|\[\$)|\.characters\b|\]characters\[/g,
];

/** Characters of a text, not of a game. */
const ofText: readonly RegExp[] = [
  /\b(?:kept|maximum)\w*Characters\b/g,
  /(?:\d|(?:length|width|TextLength|TitleLength|longestValue|longestLine)\}|\bmost|\blast eight|\bevery other run of|\bfailed tests, (?:or|and)|line-separating|\bhow many|\bkeeps its) characters?\b/gi,
  /\bcharacters (?:may not have|of a build log)|\ba character literal|\(string, character or|\bstring and character emptied|^\s*`characters; 1 to/g,
  /\breplaces every character but\b/g,
];

/** The lines of a source text that speak of what only this app has. */
function conceptual(text: string): { readonly line: number; readonly text: string }[] {
  return text.split(/\r?\n/).flatMap((line, index) => {
    const rest = [...inFormats, ...ofText].reduce((left, form) => left.replace(form, ""), line);
    return concepts.some((concept) => concept.test(rest))
      ? [{ line: index + 1, text: line.trim() }]
      : [];
  });
}

/** The lines of a source text that name the app. */
function named(text: string, isCSharp = false): { readonly line: number; readonly text: string }[] {
  return text
    .split(/\r?\n/)
    .flatMap((line, index) =>
      (isCSharp ? names : [...names, languageMethod]).some((name) => name.test(line)) ? [{ line: index + 1, text: line.trim() }] : [],
    );
}

/** The files below a folder of the repository, without what a build of the tools leaves there. */
function filesBelow(folder: string): string[] {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = `${folder}/${entry.name}`;
    if (!entry.isDirectory()) return [path];
    return folder.startsWith("parity/") && ["bin", "obj"].includes(entry.name) ? [] : filesBelow(path);
  });
}

test("no file of the workflow and the capture tools names the app", () => {
  const files = scanned.flatMap(filesBelow);
  for (const known of ["workflow/src/adapter.ts", "parity/src/Parity.Capture/Program.cs"]) {
    ok(files.includes(known), known);
  }
  const found = files.flatMap((file) =>
    named(readFileSync(join(root, file), "utf8"), file.endsWith(".cs")).map(
      ({ line, text }) => `${file}:${line}: ${text}`,
    ),
  );
  deepStrictEqual(
    found,
    [],
    "Take the name from workflow/adapter.json.",
  );
});

test("no file of the workflow speaks of what only this app has", () => {
  const found = filesBelow("workflow/src").flatMap((file) =>
    conceptual(readFileSync(join(root, file), "utf8")).map(
      ({ line, text }) => `${file}:${line}: ${text}`,
    ),
  );
  deepStrictEqual(found, [], "Take the word from workflow/adapter.json (documentName).");
});

test("no file of the capture tools or the contracts speaks of the app's modes", () => {
  const found = [...filesBelow("parity/src"), ...filesBelow("contracts/schemas")].flatMap((file) =>
    readFileSync(join(root, file), "utf8")
      .split(/\r?\n/)
      .flatMap((text, index) => (/career/i.test(text) ? [`${file}:${index + 1}: ${text.trim()}`] : [])),
  );
  deepStrictEqual(found, [], "The modes stand in workflow/adapter.json (forms, savedMode).");
});

test("a line that names the app is found, and a general one is not", () => {
  const naming = [
    'const executable = "ChummerGenSR4.exe";',
    "// Only Chummer does this.",
    'if (path.startsWith("Core/")) return;',
    'join(root, "Core")',
    'const languages = "bin/lang/de.xml";',
    'form === "frmCareer"',
    'form === "frmSelectGear"',
    "LanguageManager.Instance",
    'call.name === "GetString"',
    "const karma = 400;",
    "internal sealed class ChummerUiDriver",
    `private const string Pinned = "${adapter.originalSha256}";`,
  ];
  deepStrictEqual(
    naming.filter((line) => named(line).length === 0),
    [],
  );
  const general = [
    "for (const folder of compiledFolders) copy(folder);",
    "// The core of the difference lies at nearly the same place.",
    "const form = formOfMode(item.mode);",
  ];
  deepStrictEqual(general.flatMap((line) => named(line)), []);
  deepStrictEqual(named("string text = Encoding.UTF8.GetString(bytes);", true), []);
});

test("a line that speaks of a character of the game is found, and one of a text or a format is not", () => {
  const speaking = [
    "/** The form the character opens in. */",
    "`the app saved ${count} characters otherwise`",
    'const text = "every saved character stays the same";',
    "function characterOf(path: string) {}",
    'if (form === forms.career) return "in career mode";',
    'mode: z.enum(["build", "career"]),',
  ];
  deepStrictEqual(
    speaking.filter((line) => conceptual(line).length === 0),
    [],
  );
  const others = [
    "`lines of at most ${width} characters`",
    "const maximumDiffCharacters = 60_000;",
    'join(root, "parity", "cases", "characters.json")',
    "`every saved ${documentName} stays the same`",
  ];
  deepStrictEqual(others.flatMap(conceptual), []);
});
