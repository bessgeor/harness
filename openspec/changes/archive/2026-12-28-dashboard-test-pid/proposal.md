# Proposal

Origin: explicit

## Why

A stand-in in the dashboard's tests appends its process ID to a file, and the test kills that process. The file exists a moment before its first line does. A test that read it then took the empty text for process 0, and killing process 0 on Windows ends the test itself (pull request 14, Windows).

## What Changes

- The tests read only whole lines of that file.

Area: tooling only (`workflow/tests`). What the tests ask stays the same. Evidence: the test file passes here and on Windows in CI.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: one test helper alone changes.

## Impact

- None on the running program.
