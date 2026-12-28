# Several batches of a covering round at once

Origin: explicit

## Why

A full pass of the coverage loop, 696 cases, takes 9 to 11 hours, and every new capture tool asks for one. The round hands one
batch of up to 60 cases to GitHub and waits for it. No other case starts meanwhile, not on another machine and not on this one,
even when its desktop is free. `atOnce: 4` gives a single loop nothing.

## What Changes

- `remoteDesktop.batchesPerRound` in the local profile: how many batches of one covering round may be on GitHub at once. Without
  it, or with 1, nothing changes.
- With more, this machine also takes cases while its desktop is free, one at a time, beside the batches.
- A round's further batches leave one of the `atOnce` places to other loops, and start only when a place is free.
- The last batches are smaller, so that all machines end at about the same time.

A step still uses one machine: a batch, a goal's step and a repairing thread are never split. Whether a covering round may be spread
over several machines is a person's choice, so the setting is off. The capture runner and the comparison do not change, and every
finished capture stays valid.

## Impact

- `workflow/src/steps/` (a new `side-by-side.ts`, `capture-step.ts`), `workflow/src/remote-desktop/`, the local profile.
- The spec `remote-desktop`. The project needs no change.
