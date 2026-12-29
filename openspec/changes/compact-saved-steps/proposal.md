# Compact the file of saved steps

Origin: explicit

## Why

The checkpoint file holds 143 GB of steps that older versions stored whole. A round now adds about 1 % of what it did, but
what is there stays: SQLite gives no space back, and nobody removes anything. Almost none of it is ever read again.

## What Changes

- `npm run steps:compact` lists each thread and how many of its saved steps are still read. It changes nothing.
- With `--write` it puts those in a new file, reads every thread from both files and compares, and swaps them.
- The old file stays beside the new one. A person deletes it.

## Impact

- Once the old file is deleted, the state of a finished thread between its steps is gone. Its final state stays, and so do
  its folder, its captures, its job records and its costs, which are in other files. Nothing reads the steps between.
- A thread that has not finished can be resumed as before, from its last step only.
- Nothing calls the command: a merge or a restart does not start it.
