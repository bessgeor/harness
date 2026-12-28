# Proposal

Origin: explicit

## Why

A test of the lane agent stops a run 300 ms after it asked for it. On a slow CI machine the command had not started by then, so there were no apps to stop, and the test failed (pull request 3, Windows).

## What Changes

- The test stops the run once the command has printed its first line, which shows that it runs.

Area: tooling only (`workflow/tests`). What the test asks stays the same. Evidence: the test file passes here and on Windows in CI.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: one test alone changes.

## Impact

- None on the running program.
