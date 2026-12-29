# A project's own block is repaired in the project's repository

Origin: explicit

## Why

A project's own blocks are programs that the harness starts. The loop could repair one only while the project lay in the
harness's repository, since a repair was made and published there. No project does any more: Chummer has a repository of
its own, and so will every other one. A block that broke would have stopped the loop until a person mended it, although
George settled that the harness may repair a project's own block, and only propose a change of one that judges.

## What Changes

- What a project's block broke on is kept: its request, its output and the commit of the source it worked on.
- After such a failure the loop repairs the block itself: a plan, a change of the block's own files, a review, and a
  proof that the block now answers the very request it broke on.
- The repair is a pull request in the project's repository. The loop merges it once CI passed when the block judges
  nothing. When it judges, the pull request is a proposal that only a person merges.
- The merged block, and nothing else of the default branch, is committed to the project's checkout.
- Blocks leave the list of files that a repair of the program may change.

## Impact

- No check gets more forgiving: the loop still merges no change of what judges its work.
- A loop without `--self-repair` stops at a broken block as before.
- Chummer's adapter, goals and checks stay as they are.
