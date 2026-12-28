# CI refuses a goal whose test projects are not there

Origin: explicit

## Why

Two goals still named test projects that had moved to the harness's repository. A thread found that only at its first
test run, after it had captured every case for 50 minutes.

## What Changes

- A test in CI reads every goal file of the project and fails when a test project it names does not exist.
- It runs when a goal file changes and when the project's tests do.

## Impact

- One fast test. A thread itself behaves as before.
