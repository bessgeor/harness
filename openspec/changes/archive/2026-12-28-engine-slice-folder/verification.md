# Verification

Tested on Linux, Node 22, git 2.43 and Python 3, with the real GSD Path 1.7.1. The same tests run in CI on Windows. No
model ran.

- **The start** (`gsd-path-new-project.test.ts`): a slice starts from a commit that origin does not have, with the goal's
  intent unchanged, at the end of Decide, also when research answered a question that the decisions took out. GSD Path approves a plan in it. Opened again it keeps that plan, and the goal's
  folder stays where it was.
- **An interruption** (same file): a slice that was opened before the goal had its decisions is refused, and goes on once
  they are there.
- The other tests of that file, the type check of `workflow/`, `npm run ci:test` and the OpenSpec check pass.

## Not verified

- A whole slice planned and built by jobs in such a folder. That comes with the run of a goal from start to end.
