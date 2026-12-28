# Ask a person for a goal, and keep no approval in its file

Origin: explicit

## Why

The engine wanted a fingerprint of the approved goal in the goal's file, which a person would write by merging a pull
request. George, whose approval it is: "No need to keep my approval just make harness request human. If you run the
harness, present me as, with summary and any questions, like we had a thread on the design (I'd run a thread per goal)".

## What Changes

- The harness asks for a person: it lays a request with the goal, its intent and its decisions into the goal's records,
  and waits. Whoever runs the harness shows it to the person and passes on what they said.
- The goal's file holds no fingerprint any more, and no pull request is an approval.

## Impact

- Area: what judges the work in the new engine. The stop stays; only the way to answer it changes. No prompt changes.
- The command that passes an answer on comes with the change that lets the harness run a goal through the engine.
