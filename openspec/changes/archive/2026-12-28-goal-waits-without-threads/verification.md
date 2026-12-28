# Verification

Tested on Linux, Node 22. The same tests run in CI on Windows. Jobs, builds and captures are scripted.

- **After a thread** (`goal-loop.test.ts`): a goal that needs a person ends a loop with nothing else to do after that one
  thread, with the reason; with `--goals` the next ready goal follows, and the first one is not given up.
- **Before a thread** (`goal-folders.test.ts`): a goal leaves the ready ones with an open question and with a request
  nobody agreed to, and comes back with the answer, with the consent, and when its intent changed after the request. It
  never gets a folder of its own, and one that waits does not keep its files from the goals after it.
- **From start to end** (`gsd-path-goal.test.ts`, with the real GSD Path 1.7.1): the thread that stops for a person marks
  its goal, and neither the one that reaches the goal nor the one without a plan does.
- The tests of the goal stage, the loop and the publication pass, and so do the type check, `npm run ci:test` and the
  OpenSpec check. Four tests in `project-goals.test.ts` need the real project beside the harness and run in CI.

## Not verified

- A whole loop with `--goals` around a goal of the engine, and an answer given while such a loop runs.
