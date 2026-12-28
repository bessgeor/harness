import { parse, type TestCase } from "junit2json";

/** What the tests of a run showed, by the names of its JUnit report. */
export type JUnitResults = {
  /** How many tests ran, passed or not. */
  readonly tests: number;
  readonly skipped: number;
  /** The tests that failed, each with what it said. */
  readonly failed: ReadonlyMap<string, string>;
  /** The names under which every test passed, each alone and after its class. */
  readonly passed: readonly string[];
};

/** A suite as some programs write it: with suites in it, or with tests beside them. */
type Suite = { readonly testsuite?: readonly Suite[]; readonly testcase?: readonly TestCase[] };

const casesOf = ({ testsuite = [], testcase = [] }: Suite): TestCase[] => [
  ...testcase,
  ...testsuite.flatMap(casesOf),
];

/** Reads a JUnit report; a text that is no whole one gives null. */
export async function readJUnit(text: string): Promise<JUnitResults | null> {
  let report: Suite | undefined;
  try {
    report = (await parse(text)) as Suite | undefined;
  } catch {
    // It broke off or is no XML.
    return null;
  }
  if (report == null) return null;
  const passed = new Set<string>();
  const others = new Set<string>();
  const failed = new Map<string, string>();
  let tests = 0;
  let skipped = 0;
  for (const { name = "", classname = "", failure, error, skipped: skips } of casesOf(report)) {
    const names = classname === "" ? [name] : [name, `${classname}.${name}`];
    const problem = (failure ?? error)?.[0];
    const isSkipped = problem === undefined && skips !== undefined;
    for (const each of names) (problem === undefined && !isSkipped ? passed : others).add(each);
    if (isSkipped) {
      skipped++;
      continue;
    }
    tests++;
    if (problem === undefined) continue;
    const said = [problem.message ?? "", (problem.inner ?? "").trim()];
    failed.set(names.at(-1)!, said.filter((part) => part !== "").join("\n") || "no message");
  }
  return { tests, skipped, failed, passed: [...passed].filter((name) => !others.has(name)) };
}
