# Design

## Commands, not a new kind of block

A block judges and answers once; a build leaves files and a test run names its tests. Both were weighed as blocks for
new places. A command with `{output}` or `{results}` in it is less to write for a project, and the harness keeps its own
rules on what counts as passed. They start as blocks do: without a shell and without the harness's keys, with a time
limit.

## JUnit as the report

Most test programs write it themselves or through a common add-on (Node, pytest, Gradle, Maven, Go, Jest, .NET), and it
names every test; an exit status alone can't show a lost one.

`junit2json` 4.0.0 (MIT, over `xml2js`) reads it. It was tried beside `test-results-parser` 0.4.7 on six reports: it read
nested suites, tests beside suites, printed text that looks like a test, and refused a report that broke off, while the
other lost the nested and the lone tests. A reader of our own with regular expressions was written first and dropped.
The names and counts that a step is judged by are still ours (`goal/junit-report.ts`).

## What counts as passed

- One clean run of at most three, as for `dotnet test`. A test that fails in both of the first two runs ends it.
- No report, no test that ran, a status other than 0 without a failed test, or a run past its limit is a failure.
- At least as many tests as before, not more skipped ones than before, and every test that a plan named, by its name in the
  report. A name that several tests share counts only when all of them passed.

## A step without a comparison

After the blocks for `close-wave` the step is done: all its tests ran in the check on this very change. It goes on as an
already verified change, so what commits, merges and records it is the same as for any other step.

A project's own command may need any file of the repository. The first accepted source of a thread holds only the compiled
folders, so it is built from a checkout of its commit.

## Left out

- A command gets no choice of tests: a developer who asks for a few tests gets all of them.
- A desktop: a project whose app has windows and no original can't show them to a test yet.
