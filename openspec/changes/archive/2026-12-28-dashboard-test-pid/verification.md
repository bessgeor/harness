# Verification

- On Linux all tests of `loop-dashboard.test.ts`, the type check of `workflow/` and `npm run openspec:validate` pass.
- The failed CI log shows the test file ending with code 1 inside the test that kills the stand-in, without a failed assertion. An empty file gives the number 0, and `process.kill(0)` names the test's own process.

Not verified: the race itself. It was read from the code and the log, and not made again.
