# Verification

- **All or none** (`adapter.test.ts`): each of the thirteen values is left out of Chummer's adapter in turn and is
  refused by its name; each of the eleven outside `app` alone, beside a project without an original, is refused too.
- **Chummer's values and words** are the same, value for value (`adapter.test.ts`, `app-options.test.ts`). The prompts
  to diagnose, challenge, rank, write a scenario, repair, plan a repair and do a part of it were written by the old and
  the new code and are the same to the letter.
- **A project without an original**: the workflow, the loop, discovery, the inventory, the retros and the list of
  questions were started in a scratch project. Each loads and stops only for its usual reasons (no such goal, no case
  file); `npm run parity` ends with status 3 and says that there is no original.
- Type check, and the 505 tests on goals, coverage, captures, repairs, discovery, prompts and options; two of them need
  Chummer's checkout and pass there.

## Not verified

- A goal in such a project. It needs the project's own build and test commands, the next change.
