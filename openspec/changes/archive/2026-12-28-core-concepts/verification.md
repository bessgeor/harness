# Verification

- **Prompts**: with `documentName` put back to "character", the sources of all changed prompts are the same as before,
  letter for letter, but for one comment. The sample project's adapter says "character", as Chummer's will.
- **The test finds the concepts** (`app-names.test.ts`): before the change it named 47 further lines of `workflow/src/`
  after the prompts were done; now none. It finds five made-up lines that speak of a character or of career mode, and
  passes five that hold a format's word or count the characters of a text.
- `adapter.test.ts`: the word is taken from the adapter, is "document" without one, and may be one word only.
- Chummer's present adapter, without the word, is read as before (`project-*.test.ts` against its repository).
- Type check and the tests of prompts, discovery, repair, goals, coverage and publication.

## Not verified

- A prompt of the running loop. Until Chummer's adapter has the word, its prompts say "document" there.

## Left for the next change of the capture tool

- "build" and "career" as the modes of a case, `characters` in the case file, in run folders and as a coverage measure,
  the level `character`, and the names in `parity/src/`.
