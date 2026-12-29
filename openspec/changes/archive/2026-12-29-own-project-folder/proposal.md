# Build a goal beside other project folders

Origin: explicit

## Why

The first real goal was defined, approved and planned, and its build stopped before the first task ran: `dispatch
records require exactly one primary worktree for the bound branch`. GSD Path asks this when a task gets a checkout of
its own, which happens as soon as a round has two tasks. It expects one project folder in a repository. The harness
keeps one for the goal and one for each slice, so every goal that it defines and then builds with tasks side by side
stops there. No test had both: the tests of whole goals had one task in each wave, which is built in the project's
folder, and the tests with tasks side by side had one project folder.

The stopped build could not go on either. The checkout of the first task was made, the driver had no record of it, and
it refused to use or to replace it.

## What Changes

- A task's own checkout belongs to the project folder that the build was started for, whatever other folders the
  repository has.
- A checkout that was made for a task that never started is given up before the next round, and the task starts again.

## Impact

- GSD Path's files stay as published. No check changes, and approvals and approved plans stay valid.
