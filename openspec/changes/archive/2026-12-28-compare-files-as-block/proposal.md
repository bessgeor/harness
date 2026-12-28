# The comparison of saved files is a general block

Origin: explicit

## Why

Whether a build saves a file as the original does is decided in the harness's core. Any project whose app writes files
needs this, and one with files of another kind has to be able to bring its own comparison.

## What Changes

- Blocks get a further place, `compare-files`: whether files are the same as the ones expected.
- The pack `files` holds the harness's block for it, `same-text`, with the rules that the core had: the encoding and
  line endings don't count, IDs count by where they recur, everything else counts.
- A goal's step and the coverage goal's comparison have saved files compared through it.

## Impact

- It judges. The rules are the same ones, no prompt changes, and what the developer is shown stays the same.
- No goal file and no project has to change. A project's own block for the place wins over the harness's.
- The capture of the saved characters stays where it is.
