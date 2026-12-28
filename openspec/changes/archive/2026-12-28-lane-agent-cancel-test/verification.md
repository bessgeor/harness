# Verification

- On Linux all 15 tests of `lane-agent.test.ts`, the type check of `workflow/` and `npm run openspec:validate` pass.
- Before, the agent counted a run that was stopped before its start as one without apps, which is right; the failed CI log shows an empty list of stopped folders after 1.3 s.

Not verified: the slow start itself. It was not made again on purpose.
