# A goal names its guards, and code counts whether one got worse

Origin: explicit

## Why

A goal says what shows its success, but nothing says what work toward it must not harm outside of that: how big the app
is, how long it takes, what another part does. George asked for both for each goal, "what indicates success, what
protects us from failure (incl unrelated to success metric areas)", and for measures that code takes, with review rules
only as a backup.

## What Changes

- A goal that changes the source can have `guards`. Each says what it protects, how the work could harm that, and how
  code checks it: a number that a block for `measure` counts, with the direction that is better, or a test that has to
  stay and to pass.
- A guard also says when it is checked: with every task, with what a round of tasks makes together, or only at the
  goal's end, for a slow one. All numbers are counted once more before the goal is met.
- The program counts each number itself before the first change toward the goal and keeps it over all threads. No change
  may make it worse, by any amount.
- What got worse goes back to the developer with both numbers and what the block found.
- A goal is refused when a guard counts what the goal's own measure counts, names an unknown block or test project, or
  has a block that the goal's steps could change.
- Every job of the goal reads what the guards protect.

## Impact

- Area: only the harness. It judges: a goal can get more checks, never fewer.
- Goals without guards, so all of today's, run as before and their prompts are the same.
- Not here: the step that finds a goal's guards and shows them to a person with the goal, the trial that a guard notices
  harm, numbers that vary by chance, and guards that outlast their goal.
