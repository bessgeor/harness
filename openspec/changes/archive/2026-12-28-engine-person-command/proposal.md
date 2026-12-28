# A command that shows what a goal asks a person

Origin: explicit

## Why

The new engine can stop for a person twice: with questions of a job, and with the finished intent and decisions. George:
"just make harness request human. If you run the harness, present me as, with summary and any questions, like we had a
thread on the design (I'd run a thread per goal)". The thread that runs the harness has no way yet to read what is asked
or to pass an answer on.

## What Changes

- `npm run person` lists the goals that wait for a person, shows all that one of them asks, and takes the answers from a
  file.
- The questions of the jobs are kept in the goal's records, beside the request, until they are answered. The phases read
  the answers there themselves.

## Impact

- Area: the engine, which nothing in the loop calls yet. No prompt and nothing that judges the work changes.
- The summary for the person stays with the thread that shows it.
