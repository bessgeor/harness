# Run a goal through the engine from start to end

Origin: explicit

## Why

The parts of the new engine are built: a goal's phases up to its decisions, the request to a person, the plan of a slice
and its build. Nothing calls them yet. A goal needs a way from its text to a merged change, and the old way has to stay
until the new one has proven itself.

## What Changes

- A goal's file may name `"engine": "gsd-path"`. Its steps are then planned and built by GSD Path; every other goal goes
  on as before.
- Such a step defines the goal once, stops for the person, plans a slice from the accepted source, builds it wave by wave
  and hands it to the promotion that every step has. The merge and the pull request stay as they are.
- The engine keeps its checkpoints in a database of its own.

## Impact

- Area: the goal stage and the engine. No goal names the engine yet, so nothing that runs today changes. No prompt and no
  check changes. Letting a real goal use it is a change of that goal's file, which only a person makes.
