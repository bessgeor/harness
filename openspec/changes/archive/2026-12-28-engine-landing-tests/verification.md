# Verification

Tested on Linux, Node 22, git 2.43 and Python 3. The same tests run in CI on Windows. Agents, builds and test runs are
scripted; no model and no app ran.

- **Before the landing** (`gsd-path-rounds.test.ts`): only the test the plan names and the one the developer asks for run,
  by their full names. When the asked test did not run and pass, the change goes back with its name before any review. The
  developer is told how to ask, and the reviewer that all others run later.
- **Any number** (same file): twelve quick tests and one with a window all run before the review; with 700 names the whole
  project runs.
- **At the landing** (`gsd-path-wave-check.test.ts`): the wave's check still runs all tests, without a filter, and refuses
  tasks that fail only together. `gsd-path-build-repair.test.ts` has the engine repair them.
- **Today's goal loop** (`goal-loop.test.ts`, `goal-graph.test.ts`): runs all tests at each step as before, with the same
  prompts and answers.
- `npm run ci:test`, `npm run workflow:typecheck` and `node ci/app-lines.mjs` pass.

## Not verified

- The new sentences of the prompt with a real model, and a filter on real test projects.
