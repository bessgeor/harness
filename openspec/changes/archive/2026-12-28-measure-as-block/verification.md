# Verification

- **The same numbers**: Chummer's `Core/` was built and measured for `character-model` by the tool alone, as before, and
  through the block. Both reports are the same byte for byte: 97 types, 759 uses. Linux, December 28.
- **The block** (`block-measure.test.ts`): it passes on what the goal forbids, fails for one use or another framework,
  says why a build cannot be measured, and a tool that breaks is a setup error.
- **The real tool** (`PackBlockTests`): the script starts it and answers for models without, with one and with two uses,
  and for a missing root. It runs in CI on Windows with the parity tools.
- **Guards** (`guarded-goals.test.ts`) and the rules of a goal pass with the same expectations.

## Not verified

- A step of a live goal on the PC measured through the block.
