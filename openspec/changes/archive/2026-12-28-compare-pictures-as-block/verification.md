# Verification

- **The same results** (`PicturesBlockTests`, in CI on Windows): for the same picture, one pixel, a comma for a point,
  another size, a missing picture and a recorded number that the pixels contradict, the block leaves the report and the
  crops that the tool leaves by itself, byte for byte, and answers with the report's status.
- **The known differences** (`KnownDifferencesTests`) run over the tool, which this change does not touch.
- **The block** (`block-pictures.test.ts`): its options, its findings, a tool that breaks or contradicts its report, a
  project's own block, and unclear answers.
- **The step** (`steps.test.ts`): a report of an earlier comparison never stands in for a missing one, and another block
  is another comparer.

## Not verified

- A thread of the live loop on the PC that compares through the block.
