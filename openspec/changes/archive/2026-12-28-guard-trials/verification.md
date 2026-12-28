# Verification

Tested on Linux with Node 22; the same files run in CI on Windows before the merge.

- **A trial** (`gsd-path-goal.test.ts`), with a real program as block and scripted models and builds: a guard whose number
  stays the same with its harm, a harm whose text is not in the file and one in a test project each go back with that
  reason; no person is asked, no checkout is left, and the source is as it was.
- **A guard that notices**: the number rises in the harmed copy, and a test fails there; the goal then goes on to its
  merge, and the person's request says what was broken.
- **A harm that does not build** goes back with what the build said, for a guard that counts and for a test.
- **What a person reads** (`goal-guards.test.ts`): the trial is part of the guard's line.

## Not verified

- A harm that a real model names, and how long its build takes on the PC.
