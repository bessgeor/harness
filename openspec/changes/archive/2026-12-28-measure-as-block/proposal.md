# The library check is a block of the .NET pack

Origin: explicit

## Why

The check of a compiled library is built into the harness's core, though only a .NET project has one. A project of
another kind could not bring its own measure.

## What Changes

- Blocks get a further place, `measure`: how far a goal is reached.
- The pack `dotnet` holds the first block of the harness's own: `model-closure`. It has the same tool,
  `Parity.ModelClosure`, read the library and answers with the tool's report.
- `measure.tool` of a goal's file names the block. Every assessment, step check, guard and CI's check of met goals run
  it through the contract for blocks.

## Impact

- It judges, so a person decides on the merge. The tool and what counts are unchanged, and no prompt changes.
- No goal file and no project has to change: a project that names no pack has the block of the pack `dotnet`.
- The report's shape is still the one that the goal's prompts and its progress know.
