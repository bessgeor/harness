# The same code builds the same app

Origin: explicit

## Why

A completed capture is used again while the app's files are the same. The .NET build writes the commit into the class
library and its symbols, so every merge made another file from the same code, and every case was captured again. For the
first goal of the engine that is about 50 minutes, although only a goal file had changed.

## What Changes

- The build of the app no longer asks git for the commit, so its files depend on the code alone.

## Impact

- `parity/scripts/build-candidate.mjs`. The first build with it differs once more from the one before, so the cases of a
  goal that builds the app are captured once again. The copy of the original that coverage uses is not built and stays.
- The app shows no commit anywhere: its version comes from its own assembly attributes.
