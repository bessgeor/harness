# Early waves compare the cases that show their change

Origin: explicit

## Why

Every wave of a slice compares the app with the original in every case. For Chummer that is 641 cases and hours of
desktop time for each wave, although only what passes the last wave is accepted. A plan also has to name one to three
cases for each task, which the planner can only guess.

## What Changes

- A wave that another one follows compares few cases: those that together run every method of the changed files' types
  which any case runs, and those the plan names. The other checks stay as they are.
- The last wave compares every case, the few that show the change first. Only it leaves the proof of all checks, and a
  step that was compared in a part of the cases cannot be promoted.
- An early wave compares every case too when its change cannot be put down to methods.
- A plan may leave its tasks' screen cases empty.

## Impact

- No check gets more forgiving: what is accepted passed every case, as before. A difference that the few cases miss
  is found in the last wave, and is repaired there.
- Both planners' prompts change (`goal-v5`, `slice-v2`).
- The methods the cases run are known from the next measurement of the coverage goal on. Until then every wave compares
  every case.
