# Split the agent guide

Origin: explicit

## Why

`AGENTS.md` holds 166 KB. Claude Code reads it whole at the start of every session in this repository, before the first word about the task. Claude Code's documentation advises under 200 lines, because a longer file costs context and is followed less well. The file grew from 77 KB on December 20, since each change describes its part there, and 88 of the 110 pull requests merged from December 26 to 28 edited it, so changes side by side meet in the same text.

## What Changes

- `AGENTS.md` keeps the rules for every change and a table of the guides, in under 10 KB.
- What is about one part moves, word for word, to a guide of its own in `docs/guide/`.
- A test of `npm run ci:test` fails when `AGENTS.md` grows past 16,000 characters or 200 lines, or when its table and the guides differ.
- Area: only process and docs. Evidence: a script that finds every line of the old file in the new ones, and the test.

## Capabilities

### New Capabilities

### Modified Capabilities

- `development-process`: where the rules for agents stand and how long the file may be.
- `visual-parity-capture`: the sourcebooks of the suite are named in the guide on capturing.

## Impact

- `AGENTS.md`, `docs/guide/`, `ci/test/`, `README.md` and a comment in `.github/workflows/ci.yml`.
