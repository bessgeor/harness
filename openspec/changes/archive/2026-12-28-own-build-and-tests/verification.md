# Verification

- **A goal from start to end without an original** (`scratch-project.test.ts`): the composed workflow runs in a copy of
  `workflow/tests/scratch-project`, a command line tool in JavaScript, with real git, builds, tests and its own block,
  and with scripted answers for the models. The first change breaks the tool; the project's test sees it and it goes
  back before a review. The second is accepted and merged, the goal is met, the exit status is 0, and no prompt speaks of
  C#, screens, saved characters, a released app or Chummer.
- **What counts as passed** (`project-commands.test.ts`): no report, a report that broke off, no test that ran, a status
  without a failed test, a run past its limit and an old report are all failures; one that fails once is run again.
- **Refusals** (`goal-without-original.test.ts`, `adapter.test.ts`): a goal without the comparison beside an original,
  with one where there is none, with an unknown test command, a desktop, or nothing that judges a step; commands
  beside an original; more skipped tests than before.
- **Nothing changes for Chummer**: each prompt that the tests of the goal stage and of the build engine make was written
  by the old and the new code, 606 of all kinds of jobs, and none differs. The tests of the goal graph, the
  workflow graph and the engine pass unchanged.
- Type check and the tests of the harness.

## Not verified

- Such a goal with real models, and one through the engine GSD Path or the loop. The next change does the last two.

## Known limits

- The reviewer is told which kept tests a change rewrote only where their methods can be found in C# sources.
- CI's check that a met goal stays true belongs to a project's own CI; the harness has it only for a Windows app.
