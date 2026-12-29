# Verification

Tested on Linux, Node 22 and Python 3, with the real GSD Path 1.7.1. The same tests run in CI. The jobs are scripted; no
model ran.

- **Something approved is missing** (`gsd-path-goal-end.test.ts`): the first slice brings the measure to 0, the audit
  reads the approved intent and finds a criterion open, a second slice is planned from that finding with preparatory
  tasks only, and the goal is met after the next audit.
- **A named test that does not run** (same file): the audit approves, the harness finds the test missing on the accepted
  source, and the goal stays unmet with the test's name.
- **Answers that say too little** (same file): a criterion left out, one without a test, an unknown one, and an approval
  with an open one are refused.
- **A project without an original** (`scratch-project.test.ts`): reaches its goal under the same rule.
- Goals without an engine end as before (`goal-graph.test.ts`).
- The type check, `npm run ci:test` and the OpenSpec check pass.

## Not verified

- The new audit with a real model. The goal `improvement-model` will be the first to meet it.
