# The core speaks of no character

Origin: explicit

## Why

The workflow's code named neither Chummer nor a term of its game, but it still spoke of characters and of career mode, in
prompts and in comments. For another project such a prompt is wrong: a drawing program saves no characters. Milestone 5 is
done when a tool, not a reader, finds none of Chummer's concepts in the core.

## What Changes

- The adapter may say with one word what the app keeps in its files (`app.document`), and prompts and messages use it.
- A test in CI fails for each line of the workflow that speaks of a character or of career mode.

## Impact

- With `"document": "character"` in its adapter Chummer's prompts stay the same word for word. Until Chummer's adapter has
  it, they say "document". The older program refuses an adapter with the word, so the harness is loaded first.
- The formats keep their words until the capture tool changes next, since every case is taken again then: the case file,
  the names of levels and measures in records, and the capture tool itself.
