# Verification

On December 28, 2026, on Linux:

- `npm run workflow:typecheck` passes, and so do the tests of tools, abilities, repairs, the program's repository and the project's harness version (85).
- The new tests put a recorded proposal into another repository. Without the change they fail: the merged one is recorded as `not_merged`.
- Not checked here: `gh` itself with an address of another repository. The runner reads both recorded addresses with it on the PC before the loop starts.
