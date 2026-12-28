# Take in only a program that CI passed on

Origin: explicit

## Why

Between two rounds the loop merges the harness's default branch into its folder and goes on with that program. On
2026-12-28 it did so while CI still ran on that commit. It looked for things in the way of the merge, but not at CI, so a
merge that breaks something would have reached the running loop.

## What Changes

- A newer program is taken in only once CI's `gate` passed on its commit: between two threads, after a failure, after a
  repair of the loop's own, and in the folders of further goals that run their own program.
- Until then the loop takes the newest earlier commit that passed, or keeps its program, logs why and goes on.

## Impact

- Affected specs: `self-repair`.
- `workflow/src/self/passed-program.ts`, `self-repair.ts`, `develop-ability.ts`, `workflow/src/loop-driver/host-goals.ts`.
- The check gets stricter. Takes effect after a restart of the loop's supervisor.
