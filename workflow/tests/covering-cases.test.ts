import { deepEqual, equal, match } from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import {
  coveringCases,
  keepRunsPlace,
  knownRuns,
  type ChangedSource,
  type KnownRuns,
} from "../src/coverage/covering-cases.js";
import { methodRunPath } from "../src/coverage/method-runs.js";
import { plannedCase, scratch } from "./diagnosis-fixtures.js";

/** An app whose methods are given as `Type.Method`, numbered in their order. */
const app = (methods: readonly string[], ran: Readonly<Record<string, number[]>>): KnownRuns => ({
  list: {
    methods: methods.map((text, id) => {
      const at = text.lastIndexOf(".");
      const [type, name] = [text.slice(0, at), text.slice(at + 1)];
      return { id, type, name, signature: "()", accessor: false };
    }),
  },
  ran: new Map(Object.entries(ran)),
});

const suite = ["one", "two", "three", "four"];
const known = [
  app(["App.Gear.Load", "App.Gear.Save", "App.Armor.Load", "App.Gear/Part`1.Add", "App.Idle.Run"], {
    one: [0],
    two: [0, 1],
    three: [2],
    four: [3],
  }),
];
const edit = (path: string, before: string | null, after: string | null): ChangedSource => ({
  path,
  before,
  after,
});
const gear = edit("Core/Gear.cs", "class Gear { int a; }", "class Gear { int b; }");
/** Which files name a type, of those that the tests use. */
const naming = (types: readonly string[]) =>
  types.includes("IPart") ? [edit("Core/Armor.cs", null, "class Armor : IPart { }")] : [];
const cases = (...sources: ChangedSource[]) => coveringCases(sources, known, suite, naming);

test("few cases run every method of the changed types that any case runs", () => {
  // Case one adds nothing to case two. A changed field counts as its type.
  deepEqual(cases(gear), { cases: ["two"] });
  const armor = edit("Core/Armor.cs", "class Armor { }", "class Armor { void New() { } }");
  deepEqual(cases(gear, armor), { cases: ["two", "three"] });
  const nested = "class Gear { class Part<T> { } }";
  deepEqual(cases(edit("Core/Gear.cs", nested, `${nested} // moved`)), { cases: ["two", "four"] });
  // A type counts where it was too.
  deepEqual(cases(edit("Core/Gear.cs", "class Gear { }", null)), { cases: ["two"] });
});

test("what the original and the build ran both count", () => {
  const build = app(["App.Gear.Weigh"], { four: [0] });
  deepEqual(coveringCases([gear], [...known, build], suite, naming), { cases: ["two", "four"] });
});

test("a new file counts by its types only, as only changed code can use it", () => {
  const added = edit("Core/New.cs", null, "class New { }");
  deepEqual(cases(gear, added), { cases: ["two"] });
});

test("a type without a listed method counts by the types of the files that name it", () => {
  const part = edit("Core/IPart.cs", "interface IPart { }", "interface IPart { int A { get; } }");
  deepEqual(cases(gear, part), { cases: ["two", "three"] });
});

test("a change of nothing in the app is shown by the one case that runs most of it", () => {
  deepEqual(cases(), { cases: ["two"] });
});

test("every case is needed whenever the change cannot be put down to methods", () => {
  const reason = (...sources: ChangedSource[]) => {
    const found = cases(...sources);
    return "every" in found ? found.every : `only ${found.cases.join()}`;
  };
  match(reason(gear, edit("Core/Core.csproj", "<a />", "<b />")), /Core\.csproj is no C# file/);
  match(reason(gear, edit("Core/Kind.cs", "enum Kind { A }", "enum Kind { B }")), /no listed method has to do with/);
  match(reason(gear, edit("Core/Bad.cs", 'class Bad { "', "class Bad { }")), /cannot be read/);
  const idle = edit("Core/Idle.cs", "class Idle { }", "class Idle { int a; }");
  match(reason(idle), /no case runs/);
  match(reason(edit("Core/New.cs", null, "class New { }")), /no case runs/);
  for (const nothing of [[], [app(["App.Gear.Load"], {})]]) {
    const found = coveringCases([gear], nothing, suite, naming);
    match("every" in found ? found.every : "", /not known/);
  }
});

test("the kept runs are found again, and only those of the cases as they are now", () => {
  const folder = scratch("runs-");
  const planned = [plannedCase(folder, "alpha"), plannedCase(folder, "beta", "career")];
  deepEqual(knownRuns(folder, planned), []);
  const runs = join(folder, "app");
  mkdirSync(join(runs, "cases"), { recursive: true });
  const list = { schemaVersion: 2, library: "App.dll", methods: known[0]!.list.methods };
  writeFileSync(join(runs, "methods.json"), JSON.stringify(list));
  const [alpha, beta] = planned as [(typeof planned)[0], (typeof planned)[0]];
  const run = { case: alpha.name, runFolder: "run", methods: [0, 1] };
  writeFileSync(methodRunPath(runs, alpha), JSON.stringify(run));
  keepRunsPlace(folder, "original", runs);
  const [found, ...rest] = knownRuns(folder, planned);
  equal(rest.length, 0);
  deepEqual([...found!.ran], [[alpha.name, [0, 1]]]);
  writeFileSync(alpha.fixturePath, "another file");
  deepEqual([...knownRuns(folder, [alpha, beta])[0]!.ran], []);
});
