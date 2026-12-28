# Verification

Tested on Linux, Node 22 and Python 3, with the real GSD Path 1.7.1. The same tests run in CI on Windows. The jobs are
scripted; no model ran.

- **A change** (`gsd-path-goal.test.ts`): after a person's words one job runs, the new request shows the changed decisions,
  and the thread waits. After the consent the goal is planned, built and merged, and nothing is decided again.
- **A change that cannot be made** (same file): the request opens again with the same key, their words and the reason, and
  the next thread runs no job.
- **A question, and no change** (`gsd-path-intent.test.ts`): the job's question holds the work until it is answered. A
  result that leaves both files as they were is sent back. A finished change is not done again. GSD Path's state stays at
  decide/done.
- **The loop** (`goal-folders.test.ts`): a goal with a wish is ready, one whose wish was refused waits.
- The type check, `npm run ci:test` and the OpenSpec check pass.

## Not verified

- The new prompt with a real model. No prompt of the engine's phases has met one yet; the first real goal will show it.
