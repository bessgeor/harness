# Run all tests only where tasks land

Origin: explicit

## Why

Each task of the engine runs every quick test before its review, and the check of its wave runs them all again on the
combined result. George: "No double tests unless conflict on merge, but I'd think of landing tests only and maybe some
partial tests on demand before landing", and on the first version, which let a developer ask for five: "Developer shant
be limited, just let it know that full run will be triggered later in the process so it won't need to start all".

## What Changes

- Before it lands, a task runs only the tests it names, and those that its developer asks for.
- All tests run once, on what the tasks of a wave make together. That does not change.

## Impact

- Area: what judges a task in the new engine, and two sentences of the developer's and the reviewer's prompt for it. The
  goal loop of today keeps its prompts and runs all tests at every step.
- A test that a task breaks without naming it shows only at the wave, and the engine's repair task fixes it there.
