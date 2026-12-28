# Verification

Tested on Linux, Node 22, git 2.43 and Python 3, with the real GSD Path 1.7.1 and the harness's own workflow graph. The
same tests run in CI on Windows. Jobs, builds, tests and captures are scripted; no model and no app ran.

- **From start to end** (`gsd-path-goal.test.ts`): a goal is inspected, defined, researched and decided, and the thread
  ends with the reason that it waits for a person. A second thread asks no job. After the consent the third plans two
  tasks, builds them in two waves, checks them, and merges them as one step without `.project/`; the goal is met.
- **A no, and no plan** (same file): the person's words are the reason that the goal waits. A planner that finds no task
  makes a rejected step, and the next thread plans again and defines nothing again.
- **Everything else** goes on as before: the tests of the goal stage, the goal loop and the goal's publication pass, and
  so do the engine's own tests with the new names.
- The type check, `npm run ci:test` and the OpenSpec check pass.

## Not verified

- A real model in any of these jobs, and a real goal. The first one needs a goal whose file names the engine.
- Two slices in one thread, and a disturbed check inside a slice; the build loop's own test covers going on after one.
