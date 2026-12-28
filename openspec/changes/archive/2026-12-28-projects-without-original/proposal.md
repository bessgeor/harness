# A project without an original can describe itself

Origin: explicit

## Why

`workflow/adapter.json` demands an executable, an original with its hash, forms, a registry key and a save proof. A
project that is no Windows app with an original can't state them, so no command of the harness starts there.

## What Changes

- These values are all there or none is. A project that declares an original needs every one, as before.
- The program takes them when it needs them, not while it loads. Work that needs them in a project without is a setup
  error that says so.

## Impact

- It judges nothing new. Chummer's adapter, prompts and captures stay as they are, and a value that is forgotten there
  is refused as before.
- Added to milestone 5 after its approval: without it the scratch project of that milestone could not start.
