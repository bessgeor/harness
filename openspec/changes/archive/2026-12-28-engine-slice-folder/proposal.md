# Start each slice of a goal from the accepted source

Origin: explicit

## Why

A long goal is planned in slices of up to ten tasks. The goal's folder starts from the default branch and is worked on for
days, while the harness's thread has a source of its own that it accepted so far. A slice has to be built on that source.
It also has to use the intent and the decisions that a person agreed to, without doing those phases or asking again.

## What Changes

- `openSlice` makes a folder for one slice from the accepted commit, with the goal's intent, research and decisions, ready
  to be planned.

## Impact

- Area: the engine, which nothing in the loop calls yet. No prompt and nothing that judges the work changes.
