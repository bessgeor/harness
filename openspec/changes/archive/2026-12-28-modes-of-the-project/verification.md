# Verification

- Case file loader, run on Linux in a scratch project (53 tests pass): both forms of a case file give the same cases; another project's modes are read and a wrong one is refused; several modes without a place, a mode without actions and a malformed mode are refused. Chummer's three case files are read unchanged.
- All parity projects build; their other tests run in CI on Windows.
- Workflow: the tests of the case plan, suite, steps, discovery, adapter, options, app names, abilities, triage, checks, repairs, widening, coverage and publication pass; so do the tests of Chummer's own project with its adapter and its case files and registry as they are.
- Contracts are generated and their tests pass.
- Not run: a capture with the changed tool. The first is the round that takes this in, which takes every case again.
