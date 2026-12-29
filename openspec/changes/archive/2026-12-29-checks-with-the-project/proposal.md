# The tests that read the project run with the project

Origin: explicit

## Why

On December 29 the loop gave up an ability because of its own check. The ability adjusted
`workflow/tests/app-inventory.test.ts`, which reads the source of the app. The check ran it for the sample project, which
has no such source, so every change of that file failed before its first test, whatever it said. Since the harness has a
repository of its own, the same holds for each test that reads more of the project than the sample: today seven files of
the workflow's tests and `ProjectTests.cs` of the parity tools.

## What Changes

- The checks of a repair, a proposal and an ability tell the tests that read the project itself from the others, with the
  planner that CI uses, and run them with the loop's project folder. The others still run with the sample.
- Without a project such a test counts as not passed, and the check names it.
- CI's job `proposal` gets a checkout of the project for them.

## Impact

- No check gets more forgiving. A test that could only fail before now has to pass, and to fail without the change when it
  is new.
- The capture tool, its results and the project stay as they are.
