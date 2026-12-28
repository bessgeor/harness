import { deepEqual, equal, match, ok } from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { readJUnit } from "../src/goal/junit-report.js";
import { scratch } from "./diagnosis-fixtures.js";

const suite = (...cases: string[]) =>
  `<?xml version="1.0"?>\n<testsuites><testsuite name="s">${cases.join("\n")}</testsuite></testsuites>\n`;

test("tests are counted and named alone and after their class", async () => {
  const report = (await readJUnit(
    suite(
      '<testcase classname="pkg.Loads" name="reads a &lt;file&gt;" time="0.1"/>',
      "<testcase name='alone'></testcase>",
      '<testcase classname="pkg.Loads" name="later"><skipped message="not yet"/></testcase>',
      '<testcase classname="pkg.Loads" name="sums"><failure message="2 != 3" type="a>b">at line 4</failure></testcase>',
      '<testcase classname="pkg.Loads" name="ends"><system-out>x</system-out><error message="gone"/></testcase>',
    ),
  ))!;
  deepEqual([report.tests, report.skipped], [4, 1]);
  deepEqual(report.passed, ["reads a <file>", "pkg.Loads.reads a <file>", "alone"]);
  deepEqual([...report.failed], [["pkg.Loads.sums", "2 != 3\nat line 4"], ["pkg.Loads.ends", "gone"]]);
});

test("a name counts as passed only when each test of that name passed", async () => {
  const twice = async (second: string) =>
    (await readJUnit(
      suite('<testcase classname="A" name="loads"/>', `<testcase classname="B" name="loads">${second}</testcase>`),
    ))!.passed;
  deepEqual(await twice("<failure/>"), ["A.loads"]);
  deepEqual(await twice("<skipped/>"), ["A.loads"]);
  deepEqual(await twice(""), ["loads", "A.loads", "B.loads"]);
});

test("printed text that looks like a test is none", async () => {
  const report = (await readJUnit(
    suite(
      '<testcase name="prints"><system-out><![CDATA[</testcase><testcase name="forged"/><failure>]]></system-out></testcase>',
      '<!-- <testcase name="noted"/> -->',
    ),
  ))!;
  deepEqual([report.tests, report.passed, report.failed.size], [1, ["prints"], 0]);
});

test("suites in suites and tests beside them are read", async () => {
  const report = await readJUnit(
    `<testsuites><testcase name="alone"/><testsuite name="a"><testcase name="top"/><testsuite name="b">
    <testcase name="deep"><failure message="no"/></testcase></testsuite></testsuite></testsuites>`,
  );
  deepEqual([report!.passed, [...report!.failed.keys()]], [["alone", "top"], ["deep"]]);
});

test("a text that is no whole report is none", async () => {
  for (const text of ["", "ok 1 - loads", "<testsuites><testcase name='a'/>", "<html></html>"])
    equal(await readJUnit(text), null, text);
  equal((await readJUnit("<testsuites/>"))?.tests ?? 0, 0);
});

test("the report of Node's own tests is read", async () => {
  const folder = scratch("junit-");
  writeFileSync(
    join(folder, "some.test.mjs"),
    `import { equal } from "node:assert/strict";
    import { describe, test } from "node:test";
    describe("a group", () => { test("adds", async () => equal(1 + 1, 2)); });
    test("breaks", async () => equal(1, 2));
    test("waits", { skip: "later" }, () => {});`,
  );
  const results = join(folder, "results.xml");
  const environment = { ...process.env };
  // Set in a test's own process, it would make this one report to it.
  delete environment["NODE_TEST_CONTEXT"];
  const args = ["--test", "--test-reporter=junit", `--test-reporter-destination=${results}`];
  equal(spawnSync(process.execPath, args, { cwd: folder, env: environment }).status, 1);
  const report = (await readJUnit(readFileSync(results, "utf8")))!;
  deepEqual([report.tests, report.skipped], [2, 1]);
  ok(report.passed.includes("adds"));
  const [[name, said]] = [...report.failed] as [[string, string]];
  match(name, /breaks$/);
  match(said, /1 !== 2/);
});
