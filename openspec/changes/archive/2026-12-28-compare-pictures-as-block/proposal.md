# The comparison of pictures is a general block

Origin: explicit

## Why

The harness's core starts one certain program to say where two pictures differ. A project whose pictures come from
elsewhere, or need another comparison, could not bring its own.

## What Changes

- Blocks get a further place, `compare-pictures`: whether pictures are the same as the ones expected.
- The pack `pictures` holds the harness's block for it, `picture-differences`: a script over the unchanged
  `Parity.Compare`.
- The compare step of every case runs the block, and its files are part of what identifies a comparison.

## Impact

- It judges. The tool, its report and its crops are unchanged, and no prompt changes.
- Every case is compared once more after the update, since the comparison is identified anew. No case is captured again.
- No goal file and no project has to change. A project's own block for the place wins over the harness's.
- The tool's own output no longer shows on the console: it lies in the case's run folder, in `compare-runs/`.
