# Verification

Tested on Linux with Node 22, scripted models and GSD Path's real scripts; the same files run in CI on Windows.

- `gsd-path-intent.test.ts`: inspect, define, research and decide each give up in two threads and pass in the third.
  Each time only the job at fault and the phases after it run, and the first job is told why.
- `gsd-path-goal.test.ts`: the search for guards does the same through whole threads. A slice without a plan is planned
  again by the next thread, as before.

## Not verified

- A build that gave up, in a test of its own. It leaves its step by the same way as a plan, and a new step has records
  and checkpoints of its own.
