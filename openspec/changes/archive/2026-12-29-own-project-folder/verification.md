# Verification

- `gsd-path-goal-beside.test.ts` defines a goal, has it approved and builds it in two slices with two tasks side by side
  each, in a repository with the folder of another goal. Without the change it stops with the message of the real run.
- The real stop was made again by hand: the same goal with the old driver start stopped at that message, with the
  checkout of T001 left behind. The same thread was then resumed with the change. T001 started again, both slices were
  built and the goal was met, with the approval and the approved plan from before the stop.
- `gsd-path-build-recovery.test.ts` makes such a checkout without a record and sees its task start again and land.
