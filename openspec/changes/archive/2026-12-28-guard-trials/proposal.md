# A trial shows that a guard notices harm

Origin: explicit

## Why

A guard that is found is counted twice and its test is run, but that only shows that it holds today. One that never
fails protects nothing, and nobody would see it until the harm is done.

## What Changes

- With each guard, the job that finds it also names a small change that does what the guard is there to notice.
- The harness makes this change in a copy of the accepted source, builds it and takes the guard there. A guard that does
  not fail goes back to the job, with the numbers, as does a change that cannot be made or does not build.
- The person sees with each guard what was broken in its trial.

## Impact

- Area: only goals that name the engine. No goal does yet.
- One build of the app for each guard that counts, and one run of its test for each other one, once for a goal.
- Not here: writing a test or a block that is missing, and numbers that vary by chance.
