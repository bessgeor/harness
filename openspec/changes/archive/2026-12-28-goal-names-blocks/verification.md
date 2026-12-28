# Verification

Tested on Linux with Node 22; the same files run in CI on Windows before the merge.

- **Naming** (`block-goal.test.ts`): no `blocks` and the standard names give the same, a list without the review, a
  check or the proof is refused by its name, and so are unknown names, names for other places and areas that reach the
  blocks. A thread's options are refused for them.
- **A step** (`goal-graph.test.ts`): with real programs as blocks, one for `check-task` and one for `close-wave` each send
  the step back once; the developer sees file, line and words; the refused change got no review or no window; a file that
  a block wrote is in no commit.
- **The goal's end**: a finding keeps the goal unmet without an audit; without one the audit decides.
- **A broken block** stops the thread with status 3, and the resumed thread goes on once it is repaired.
- **A wave** (`gsd-path-wave-check.test.ts`): a block passes both tasks and refuses them together; there is no proof.
- The tests of goals without blocks pass unchanged.

## Not verified

- A block of a real project in a goal, on a real machine.
- How long the extra checkout takes on the PC.
