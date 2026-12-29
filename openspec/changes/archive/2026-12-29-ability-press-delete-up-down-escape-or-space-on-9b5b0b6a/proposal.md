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
A case can now press one of five keys on a named control with the new action `pressKey`. It takes
`control` and `item`, and `item` is exactly Delete, Up, Down, Escape or Space.

- **Contracts and cases:** the case schema, the capture timing schema and the example know
`pressKey`. The expander refuses a missing or blank control, `=` in the control and any other key.
The action counts as acting.
- **Capture tool:** Delete and Space work only on a tree with a selected node. Up, Down and Escape
work only on an edit box. Nothing is pressed unless the same window is active and in front, the
control has the focus and no modifier or other of the five keys is held. The key is sent once. The
action fails if the key has no effect of its own within 5 s.
- **Coverage:** a key proves only the bindings it really raises. KeyUp and AfterCheck also need the
next capture to show the same control with no message box.
- **Discovery:** the plan vocabulary, scenario schema, job schema, plan validator and target proof
texts know `pressKey`.
- **Tests and specs:** new tests are in `key-actions.test.ts`, `KeyActionsTests.cs` and
`KeyInputTests.cs`, with spec text for the change.

This revision changes only `parity/tests/Parity.Hosted.Tests/KeyInputTests.cs`, to remove the lines
CI found to be the app's.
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
