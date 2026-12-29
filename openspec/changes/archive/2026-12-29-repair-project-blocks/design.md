# Design

- **The proof is the request itself.** A repair of the program needs a new test in its own suite. A block can be written
  in any language and its project can have any test tool, but every block reads a request and writes an answer. So the
  harness keeps the request that failed and asks it again of both versions, in checkouts of the same commit. The first
  run costs no model, and it ends the matter when the block answers after all.
- **What it does not show** is whether other requests are answered as before. The reviewer is asked that, the project's CI runs
  its own tests, and a person looks at every change of a block that judges.
- **The rounds are those of a repair of the program** (`SelfWork`), which takes another scope and another check. The
  same models write and review, and the same limits hold.
- **Only the block's files are taken in.** Merging the whole default branch in the middle of a thread could change the
  source that the thread is about, and make it take its cases again.
- **A newer block is taken first.** When the default branch holds other files of the block and nobody edited them here,
  they are taken in before anything is repaired. That is also how a proposal comes in that a person changed before the
  merge.
- **When the answer has a wrong shape for its place** (a measure without uses), the block did answer, so nothing is
  kept, and the failure goes to the repair of the program as before. That can come later, when it really happens.
- Tools were not searched for again: the work is the harness's own publishing and repairing, used for a second place.
