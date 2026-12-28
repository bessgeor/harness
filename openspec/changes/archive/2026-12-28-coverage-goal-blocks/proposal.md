# A coverage goal names its blocks

Origin: explicit

## Why

A goal that changes the source can name the blocks it runs with. A coverage goal could not, so its file did not say which
blocks read the fixture files and judge whether a case shows and saves the same as the original.

## What Changes

- `blocks` in a coverage goal's file can name the block for `read-fixtures`, `compare-files` and `compare-pictures`.
- The goal, and one that waits for it, is refused before a thread starts where the project runs another block there.

## Impact

- A goal without `blocks` works as before, and naming the blocks that run changes nothing in what they do.
- As with every change of what a goal is measured by, a goal that was met counts as not met once its file names blocks.
- An older harness refuses a file with the field, so the harness is loaded first.
