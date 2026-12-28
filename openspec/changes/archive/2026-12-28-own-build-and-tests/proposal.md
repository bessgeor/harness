# A project names its own build and test commands

Origin: explicit

## Why

A thread builds with `dotnet`, tests with `dotnet test`, and accepts a step after comparing screens and saved
characters with an original. A project without an original can describe itself since the last change, but no goal can
run there.

## What Changes

- The adapter of a project without an original names its build and test commands. Each test command writes a JUnit
  report.
- A goal there leaves out `acceptance.comparison`. Its steps are accepted by the project's tests, the goal's measure and
  blocks, and the review.
- A goal is refused before it starts when it does not fit its project: one that leaves out the comparison where there is
  an original, asks for one where there is none, names a test command that does not exist, or has neither a test nor a
  block that judges its steps.
- A thread in such a project does nothing but its goal: start, goal, conclude.

## Impact

- Nothing changes for a project with an original: the same phases, prompts and checks. Leaving out the comparison is
  refused there, so no check gets more forgiving.
- Added to milestone 5 after its approval: without it the scratch project of that milestone could not run a goal.
