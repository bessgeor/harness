import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import type { PlannedCase } from "../cases/case-plan.js";
import { tokenize } from "../inventory/code-parser.js";
import { readDocument } from "../steps/read-document.js";
import { writeDocument } from "../steps/write-document.js";
import {
  methodRunPath,
  MethodListSchema,
  MethodRunSchema,
  type MethodList,
} from "./method-runs.js";

/** A changed file of the app before and after; null where it does not exist. */
export type ChangedSource = {
  readonly path: string;
  readonly before: string | null;
  readonly after: string | null;
};

/** An app's methods, and the numbers of those that each case ran in it. */
export type KnownRuns = {
  readonly list: Pick<MethodList, "methods">;
  readonly ran: ReadonlyMap<string, readonly number[]>;
};

/** Few cases that show a change, or why every case has to: an empty choice would prove nothing. */
export type CoveringCases = { readonly cases: readonly string[] } | { readonly every: string };

/** The apps whose runs are kept: the original, and the build it was last compared with. */
const runSources = ["original", "build"] as const;

const RunsPlaceSchema = z.strictObject({
  schemaVersion: z.literal(1),
  /** The folder with the runs of the cases, whose `methods.json` lists what their numbers mean. */
  folder: z.string().min(1),
});

const placePath = (coverage: string, source: (typeof runSources)[number]) =>
  join(coverage, `runs-of-${source}.json`);
const listPath = (folder: string) => join(folder, "methods.json");

/** Notes where the newest runs of an app are, for whoever asks which cases show a change. */
export function keepRunsPlace(
  coverage: string,
  source: (typeof runSources)[number],
  folder: string,
): void {
  writeDocument(placePath(coverage, source), { schemaVersion: 1, folder });
}

/** What is known of the methods that the cases run; nothing before the first measurement. */
export function knownRuns(coverage: string, suite: readonly PlannedCase[]): KnownRuns[] {
  return runSources.flatMap((source) => {
    const place = placePath(coverage, source);
    if (!existsSync(place)) return [];
    const { folder } = readDocument(place, RunsPlaceSchema);
    if (!existsSync(listPath(folder))) return [];
    const ran = suite.flatMap((item) => {
      const path = methodRunPath(folder, item);
      if (!existsSync(path)) return [];
      return [[item.name, readDocument(path, MethodRunSchema).methods] as const];
    });
    return [{ list: readDocument(listPath(folder), MethodListSchema), ran: new Map(ran) }];
  });
}

/** A listed type's own name, without its namespace, the types around it and its parameters. */
const ownName = (type: string) => type.split(/[./]/).at(-1)!.replace(/`\d+$/, "");

const typeWords: ReadonlySet<string> = new Set(["class", "struct", "interface", "enum", "record"]);

/** The names of the types a file declares before or after the change. */
function typesOf({ path, before, after }: ChangedSource): string[] {
  const texts = [before, after].filter((text) => text !== null);
  return texts.flatMap((text) => {
    const words = tokenize(path, text);
    return words.flatMap(({ kind, text: name }, index) => {
      const isNamed = kind === "ident" && typeWords.has(words[index - 1]?.text ?? "");
      // `where T : class where U : ...` names no type, and a record struct has two such words.
      return isNamed && name !== "where" && !typeWords.has(name) ? [name] : [];
    });
  });
}

/**
 * Few cases of `suite` that together run every method of the changed files' types which any case
 * runs. The whole type counts, as a change of a field or a new method shows in its other methods.
 * A type without a listed method, such as an interface or one that is newer than the runs, shows in
 * the types of the files that name it. Every case is needed when the change cannot be put down to
 * methods that way: a file that is not C# or cannot be read, or methods that no case runs.
 */
export function coveringCases(
  sources: readonly ChangedSource[],
  known: readonly KnownRuns[],
  suite: readonly string[],
  naming: (types: readonly string[]) => readonly ChangedSource[],
): CoveringCases {
  if (known.every(({ ran }) => ran.size === 0))
    return { every: "it is not known which methods the cases run" };
  const listed = new Set(
    known.flatMap(({ list }) => list.methods.map((method) => ownName(method.type))),
  );
  const changed = new Set<string>();
  for (const source of sources) {
    if (!source.path.endsWith(".cs")) return { every: `${source.path} is no C# file` };
    let types: readonly string[];
    try {
      const declared = typesOf(source);
      types = declared.filter((name) => listed.has(name));
      if (types.length === 0 && source.before !== null && declared.length > 0)
        types = naming(declared).flatMap(typesOf).filter((name) => listed.has(name));
    } catch (error) {
      return { every: `${source.path} cannot be read: ${(error as Error).message}` };
    }
    // Only code that is changed too can use what a new file brings.
    if (types.length === 0 && source.before !== null)
      return { every: `no listed method has to do with ${source.path}` };
    for (const name of types) changed.add(name);
  }
  const runs = new Map<string, Set<string>>();
  for (const [app, { list, ran }] of known.entries()) {
    const wanted = new Set(
      list.methods
        .filter(({ type }) => sources.length === 0 || changed.has(ownName(type)))
        .map(({ id }) => id),
    );
    for (const [name, methods] of ran) {
      const own = runs.get(name) ?? new Set();
      for (const id of methods) if (wanted.has(id)) own.add(`${app} ${id}`);
      runs.set(name, own);
    }
  }
  // A change of tests alone leaves the app as it was, which the case that runs most of it shows.
  const cases = covering(runs, suite).slice(0, sources.length === 0 ? 1 : undefined);
  return cases.length === 0 ? { every: "no case runs what is changed" } : { cases };
}

/** Takes the case that runs most of what is left, the earlier of two alike, until none adds any. */
function covering(runs: ReadonlyMap<string, ReadonlySet<string>>, suite: readonly string[]) {
  const left = new Set(suite.flatMap((name) => [...(runs.get(name) ?? [])]));
  const chosen: string[] = [];
  while (left.size > 0) {
    let best = { name: "", count: 0 };
    for (const name of suite) {
      let count = 0;
      for (const method of runs.get(name) ?? []) if (left.has(method)) count++;
      if (count > best.count) best = { name, count };
    }
    chosen.push(best.name);
    for (const method of runs.get(best.name)!) left.delete(method);
  }
  return chosen;
}
