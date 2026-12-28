# The capture tool takes the modes from the project

Origin: explicit

## Why

The case file's format has a field for build mode and one for career mode, and the capture tool knows that `<created>` tells them apart. Both are facts of Chummer. They were the last ones in the core that keep another project from using the capture tool (milestone 5, last pull request).

## What Changes

- A case file holds the actions of each mode under its name in `modeActions`. Case files of the older form are read as before, so Chummer's stay as they are.
- The capture runner gets where a file says its mode from the adapter's `savedMode`, and refuses a case whose file says another one, as before.
- Records, reports and the workflow take any mode that the adapter names a form for.
- `savedMode` is needed when `forms` name several modes.
- The capture tools and contracts may not speak of career mode any more, which a test holds.

## Impact

- `contracts/`, `parity/src/`, `workflow/src/`. Case names, records and the registry stay the same.
- The capture tool changes, so every case is taken again. It is merged together with another capture change.
- The project's adapter needs `savedMode` before this is loaded.
