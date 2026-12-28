# A phase that gave up is tried again by the next thread

Origin: explicit

## Why

A goal's phases before the build outlast the thread that started them, so what they finished is not done twice. Giving
up was kept in the same way: when a phase had been refused three times, every later thread read that end and stopped at
once, after its captures and tests. Neither a fix of the harness nor more tries could free the first real goal.

## What Changes

- When the phases before the plan, or the search for guards, gave up, the next thread begins them again with new tries.
  Finished phases and their files stay, and the job is told why the last thread gave up.
- Research files are checked before any job runs again, as a fixed harness may accept them.

## Impact

- The loop still ends after three threads in a row without a merged step, so a goal gets at most nine tries of a phase
  before a person has to look.
- Planning and building belong to one step of one thread. They began anew before and still do.
