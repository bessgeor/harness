# Verification

- `covering-cases.test.ts`: few cases cover the changed types, those of the original's and the build's runs; a type
  without a listed method counts by the files that name it; every case is needed for a project file, an unreadable file,
  an enumeration nobody names, methods no case runs, and without runs.
- `gsd-path-wave-check.test.ts`: an early wave compares only the case that runs the changed class, keeps no proof of all
  checks and cannot be promoted; the same code as the last wave is compared in every case and leaves the proof. Without
  known runs an early wave compares every case.
- `gsd-path-build-loop.test.ts`: GSD Path itself builds a plan of two waves; the first compares one of two cases, the
  second both.
- `coverage-goal.test.ts`: the runs of the original and of the build are found after a measurement and a comparison.
- Chummer's history: the numbers in `design.md`, made with the real runs of its 641 cases.
- Type check.

## Not verified

- On the PC with a real slice of more than one wave.
- How often an early wave misses a difference that the last one finds.
