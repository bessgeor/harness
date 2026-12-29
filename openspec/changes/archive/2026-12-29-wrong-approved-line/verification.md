# Verification

- `gsd-path-goal-wrong-line.test.ts` takes a goal from its text to the merged change with a wrong line in it. The
  developer of the first task names the line, with a second task beside it. The thread ends without a used step, only the
  deciding job runs, the request holds the old and the new line and the same guards, and `person show` prints both. After
  the yes the planner gets the approved plan with the correction, and the goal is met in one step.
- Without the cleaning of the given-up tasks the same test stops at the checkout of T001.
- A second case has a planner name a line that is right: the request, its key and its answer stay, and the step is given
  up with the reason.
- The line of the real goal was checked by running the library as it is today: saving, loading and saving again changes
  exactly the two kinds of text that the developer named, of 24 kinds in each of the 8 texts of an improvement.
- Tests of whole goals, approvals, plans, rounds, the person's commands and the project without an original: 56 pass.
