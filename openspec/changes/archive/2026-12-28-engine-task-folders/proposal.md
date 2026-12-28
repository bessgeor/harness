# The engine builds in a real project folder

Origin: explicit

## Why

The first run of a goal through GSD Path in a composed workflow stopped before its first task: GSD Path refuses to keep
the tasks' worktrees inside the repository, and the harness told it to put them below `out/`. The tests had not shown it,
since their records lay outside the repository. A goal with `engine: "gsd-path"` could be built in no project.

## What Changes

- The tasks' worktrees lie in the harness's folder in the user's local application data (`engine/`).

## Impact

- The phases before the build don't use that folder, so a goal defined by the older program goes on with this one.
- Nothing changes for a goal without the engine.
