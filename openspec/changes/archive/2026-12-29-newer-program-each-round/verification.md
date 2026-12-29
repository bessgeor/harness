# Verification

- `supervise-loop.test.ts`: after an ability that gave up the supervisor looks once more; when that brings a newer
  program, the next thread runs with it, and when not, the loop goes on without asking a third time.
- `beside-round.test.ts`: while something runs beside the threads there is one look, and otherwise the second one follows.
- `ability-growth.test.ts`, on a real repository with a stand-in for GitHub: with nothing due, a program is held while its CI
  runs and named in the log, then taken in; not under an ability at work beside the threads; staged changes in the
  checkout are named; the record of a killed ability holds nothing up.
- Type check.

## Not verified

- A running loop. It needs a restart of the supervisor first, which is what this changes.
