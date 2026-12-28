# Verification

Tested on Linux with Node 22; the same files run in CI on Windows before the merge. Models are scripted, GSD Path's
scripts are real.

- **Outside the project** (`gsd-path-intent.test.ts`): an intent without the standing questions goes back with each of
  them; with them, research runs in their areas; decisions without an option from outside are refused.
- **What is shown** (`gsd-path-intent.test.ts`): one proof too many goes back with both numbers, and an answer without
  it is refused.
- **The person's request** (`person-commands.test.ts`): the options that lost and what keeps a criterion are printed.
- **From a goal's text to its merge** (`gsd-path-goal.test.ts`, `scratch-project.test.ts`): both ways still pass.

## Not verified

- What real models answer. The goal `improvement-model` runs again from its start with this.
- That each sentence shown is true: only the number of proofs is checked.
