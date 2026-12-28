# Keep the tests' output out of the sample project

Origin: explicit

## Why

An empty database that a test had written, `workflow/tests/sample-project/out/workflow/store.sqlite`, was committed by accident. A project's CI compares the sample project with the project, file for file, so it would fail for every project that has no such file. This repository's CI did not notice, because it runs that comparison without a project.

## What Changes

- The database is gone, and git ignores the sample project's `out/`.
- `AGENTS.md` says in which order the sample's copy of Chummer's adapter and Chummer's own are changed: here first, since this repository's CI does not compare them and Chummer's does.

## Capabilities

No requirement changes.

## Impact

`.gitignore` and documentation only. The harness runs as before.
