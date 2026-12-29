# Press Delete, Up, Down, Escape or Space on a named control

Origin: evolution

## Why

The coverage goal counts things that no case of the loop could reach. What the program could not do:

```text
No case can press a key on a control. The capture tool only sends keys of its own (Tab after
setValue, the context menu key, Escape to close menus, Ctrl+S to save). So nothing proves the 36
KeyDown and 10 KeyUp bindings out of reach: Delete on every item tree of the career and create
forms, Up and Down in the search box of ten selection dialogs, Escape in the notes dialog. The check
boxes of tree nodes (BeforeCheck and AfterCheck of the foci trees and of the advanced lifestyle
trees) are not reached either; WinForms toggles them with Space. Three message boxes about binding a
focus are shown only by such a check.
```

## What Changes

```text
Adds the case action `pressKey` (`control`, plus `item` = exactly `Delete`, `Up`, `Down`, `Escape`
or `Space`).

**Contracts and cases**
- The case schema, the timing schema, the example case and `PressKeyAction`
(`pressKey:<control>=<key>`) carry the new action.
- The expander refuses a blank control, `=` in the control and any other key.
- It counts as an acting action.

**Capture tool** (`KeyActions`)
- `Delete` and `Space` take a tree view with a selected node. `Up`, `Down` and `Escape` take an edit
box.
- It presses once, and only if the same window is in the foreground, the control has the focus and
no modifier or pressed key is held.
- It fails with `no-change` unless the key's own effect appears within 5 s. It closes any pop-up
menu the press opened.
- A held key raises a `keyboard:` failure that counts as an outside interruption, so the side runs
again, up to the usual three times. The summary schema's text for `interruptions` says so.

**Coverage and inventory**
- `key-proofs.ts` says which key proves which binding: tree `KeyDown` and check events, and text box
`KeyDown` and `KeyUp`.
- `KeyUp` and `AfterCheck` count only when the next capture shows the same control and no message
box.
- No goal is lowered, and the scope, reachable classes and unsafe bindings are unchanged.

**Discovery**
- Targets give the exact `pressKey` proof.
- The plan vocabulary, job schemas and validator accept the action only where it proves a binding
and is safe.

**Tests and specs**
- New tests: `key-actions.test.ts`, `KeyActionsTests.cs` and the hosted `KeyInputTests.cs`, with a
fake key desktop. `ScriptedUiDriver` gets the new member and can script press failures.
- Spec text is added under
`openspec/changes/ability-press-delete-up-down-escape-or-space-on-9b5b0b6a/specs/`, including the
modified rule on which interrupted sides are repeated.

**Changes in this round**
- Fixed the wrong no-effect scenario.
- Made a held key repeat the side, with a test and spec text.
```

## Capabilities

- `coverage-goal`: see `specs/coverage-goal/spec.md`.
- `interaction-discovery`: see `specs/interaction-discovery/spec.md`.
- `interaction-inventory`: see `specs/interaction-inventory/spec.md`.
- `parity-contracts`: see `specs/parity-contracts/spec.md`.
- `visual-parity-capture`: see `specs/visual-parity-capture/spec.md`.

## Impact

- `contracts/examples/parity-cases.example.json`
- `contracts/generated/csharp/CaptureSummary.g.cs`
- `contracts/generated/csharp/CaptureTiming.g.cs`
- `contracts/generated/csharp/ParityCases.g.cs`
- `contracts/generated/typescript/parity-capture-timing.ts`
- `contracts/generated/typescript/parity-cases.ts`
- `contracts/schemas/parity-capture-summary.schema.json`
- `contracts/schemas/parity-capture-timing.schema.json`
- `contracts/schemas/parity-cases.schema.json`
- `parity/src/Parity.Capture/Execution/SideExecutor.cs`
- `parity/src/Parity.Capture/Execution/SideRun.cs`
- `parity/src/Parity.Capture/Interop/NativeMethods.cs`
- `parity/src/Parity.Capture/Program.cs`
- `parity/src/Parity.Capture/Timing/TimedAppSession.cs`
- `parity/src/Parity.Capture/Timing/TimingRecorder.cs`
- `parity/src/Parity.Capture/Ui/AppSession.cs`
- `parity/src/Parity.Capture/Ui/AppUiDriver.cs`
- `parity/src/Parity.Capture/Ui/IAppSession.cs`
- `parity/src/Parity.Capture/Ui/IKeyWindows.cs`
- `parity/src/Parity.Capture/Ui/IKeyboard.cs`
- `parity/src/Parity.Capture/Ui/KeyActions.cs`
- `parity/src/Parity.Capture/Ui/KeyboardException.cs`
- `parity/src/Parity.Capture/Ui/KeyboardInput.cs`
- `parity/src/Parity.Capture/Ui/Win32KeyWindows.cs`
- `parity/src/Parity.Capture/Ui/Win32Keyboard.cs`
- `parity/src/Parity.Cases/ActionExpander.cs`
- `parity/src/Parity.Cases/ParityCase.cs`
- `parity/src/Parity.Cases/PressKeyAction.cs`
- `parity/tests/Parity.Hosted.Tests/KeyInputTests.cs`
- `parity/tests/Parity.Tests/Fakes/FakeKeyDesktop.cs`
- `parity/tests/Parity.Tests/Fakes/ScriptedUiDriver.cs`
- `parity/tests/Parity.Tests/KeyActionsTests.cs`
- `parity/tests/Parity.Tests/SideExecutorTests.cs`
- `workflow/src/coverage/screen-coverage.ts`
- `workflow/src/discovery/job-schemas.ts`
- `workflow/src/discovery/plan-validator.ts`
- `workflow/src/discovery/plan-vocabulary.ts`
- `workflow/src/discovery/scenario-action.ts`
- `workflow/src/discovery/targets.ts`
- `workflow/src/inventory/coverage-manifest.ts`
- `workflow/src/inventory/key-proofs.ts`
- `workflow/tests/key-actions.test.ts`
