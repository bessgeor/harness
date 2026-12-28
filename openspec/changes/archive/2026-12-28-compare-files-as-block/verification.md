# Verification

- **The same results**: Chummer's 20 test characters were each changed in up to eight ways: not at all, new IDs, other
  line endings with new IDs, one digit, a dropped line, two swapped lines, a reference to another ID, one space. Of
  these 160 pairs 100 really differ. The old code and the block name the same 100, with the same text to the letter, and
  none of the other 60. The comparison with an accepted build gives the same names too. Linux, December 28.
- **The block** (`block-compare.test.ts`): what counts and what doesn't, files that are missing on either side, a
  project's own block, and answers that contradict themselves.
- **Its callers** (`goal-graph.test.ts`, `coverage-goal.test.ts`) pass with the same expectations, through the real block.

## Not verified

- Saved characters of a live goal on the PC. No recorded pair of the two apps' own saves that differ was at hand, so the
  differences above are made by hand.
