# Verification

Tested on Linux with Node 22; the same files run in CI on Windows before the merge.

- **Naming** (`goal-guards.test.ts`): counts and tests are taken; a name given twice, a guard that repeats the goal's
  measure (in another order too), a test of another project, a test for the goal's end, an unknown block and one in reach
  of the goal's areas are refused by name, the blocks before a thread starts.
- **Comparing**: an equal number is not worse, and the smallest loss is, in both directions. A guard's words don't change
  what it is known by; its way to count does.
- **A step** (`goal-graph.test.ts`), with a real program as block: a change that raises the number goes back with both
  numbers and what was found, for `task` before the review and for `wave` before a window opens; the next one is accepted.
  The first developer already reads what is protected.
- **The goal's end**: a number that got worse keeps the goal unmet without an audit. A later thread on a source that is
  worse than the kept start takes no step and says why.
- **Tests as guards**: one that is missing at the start ends the thread's work, and one that a change loses sends it back.
- **A wave** (`gsd-path-wave-check.test.ts`): a guard for `wave` passes the tasks and refuses them together; a guard's
  test for `task` is in the filter of a task's own test run.
- The tests of goals without guards pass unchanged, but for the words of one message that now names guards too.

## Not verified

- A guard of a real goal, on a real machine or with real models. No goal has one yet.
- That a guard notices harm: that trial comes with the step that finds a goal's guards.
