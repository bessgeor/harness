# The adapter says where a file names its mode

Origin: explicit

## Why

The capture tool knows by heart that a character file says in `<created>` whether it was saved in build or career mode, and the case file's format has a field for each of the two. Both are facts of Chummer, so another project could not use the tool (milestone 5, last pull request). The tool will take them from the adapter. An older harness refuses an adapter with a value it does not know, so the harness has to know the value before Chummer's adapter holds it, and Chummer's adapter has to hold it before the tool needs it.

## What Changes

- The adapter may hold `savedMode`: the root element of a fixture file, the element below it that says the mode, and the mode each of its texts stands for.
- It has to name the same modes as `forms`.
- Nothing reads it yet, and the capture tool is not changed, so no case is taken again.

## Impact

- `workflow/src/adapter.ts`, the sample project's adapter, and then Chummer's.
