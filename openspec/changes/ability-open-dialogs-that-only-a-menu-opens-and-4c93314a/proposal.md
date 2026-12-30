# Open dialogs that only a menu opens, and close them with closeDialog

Origin: evolution

## Why

The coverage goal counts things that no case of the loop could reach. What the program could not do:

```text
No case can plan or count a dialog that only a menu path opens, and no case can leave such a dialog
when it has no button that is safe to press.

1. The reach analysis ignores menu paths. `invokeMenu` can already open these dialogs: by the code,
`AppSession` runs `selectTab`, the acting actions and `capture` on the active window, which may be a
modal dialog. But `analyzeReach` (workflow/src/inventory/reach.ts) calls `isProvable` without
`paths`, on purpose. So every class that only a menu item opens stays deferred, and the menu item
itself becomes `unsafe: opens <class>`. The manifest takes this result unchanged
(coverage-manifest.ts, the `checkScope` call at line 372). Targets, vocabulary and plan validator
read the manifest, so the plan validator forbids the very `invokeMenu` that would open the dialog.
In `outOfReach` this is the largest group: frmOptions alone has 251 controls and 16 actions.
frmAbout, frmHistory, frmSelectBP, the two suite dialogs and the two kit dialogs come on top.

2. The dialogs cannot be left safely. frmOptions has one closing button, cmdOK, and its handler
writes the user's registry (`SaveRegistrySettings`). It has no Cancel button and `ControlBox =
false`. frmHistory has no button at all. No case action closes a window without a button, so a case
that opens one of them can do nothing else afterwards.

3. The inventory does not know that a handler writes the registry or files. `frmOptions.cmdOK.Click`
has `effects: []`. Making the dialog reachable without more would therefore offer discovery a button
that changes the user's settings outside the run.
```

## What Changes

```text
Cases can now open the dialogs that only a menu item opens (with `invokeMenu`) and leave them with a
new `closeDialog` action.

**Not verified:** nothing was compiled, type-checked or tested. This includes the new TypeScript,
unit and hosted tests, and the C# build with warnings as errors.

**Inventory and coverage**
- The source inventory records which handlers write files or the registry, in an optional `writes`
field. A stored inventory without it gives the same analysis as before.
- The new `workflow/src/inventory/dialog-reach.ts` adds to the coverage manifest the dialogs that
menu paths open. A dialog qualifies when it is deferred only because no case opens it (or cases open
no menu), and its form events have no effect and write nothing.
- An opener must be an invocable menu item whose handler has no effect and writes nothing, and every
class it opens must be open or able to open.
- In a dialog opened this way, a binding that writes is unsafe.
- This adds items to the coverage goal. None are removed or counted without a matching comparison.
- "stays deferred" in `app-inventory.test.ts` is about the scope check, which is unchanged. The
manifest adds the dialogs that menu paths open.

**Capture tool and contracts**
- `closeDialog` is in the case and timing schemas, the example cases, the case model and the capture
tool.
- It sends `WM_CLOSE` to the active dialog and presses no button.
- It fails on the main window, on a message box (use `answerMessageBox`), and when the dialog stays
open and active.

**Discovery**
- The plan can use `closeDialog`. It is refused with no dialog open, and where closing would raise
an unsafe binding.
- The vocabulary marks such classes with `closeUnsafe`.
- Targets in these dialogs say which menu path opens them and that `closeDialog` leaves them.
- `closeDialog` counts as changing the app and proves no coverage by itself.

**Where this differs from the plan**
- A binding that was already unsafe and also writes stays unsafe, even in a dialog that was open
before.
- An empty `WM_NULL` is posted after `WM_CLOSE`, so that a WinForms modal loop notices the close.
This adds a `PostMessage` import.

**Tests and spec text**
- New: `workflow/tests/menu-dialogs.test.ts`, `CloseDialogTests.cs` with `FakeDialogDesktop.cs`, and
the hosted `CloseDialogWindowTests.cs`, which shows windows of its own.
- Existing tests changed only by one new action in the list in `SideExecutorTests.cs` and one new
member in `ScriptedUiDriver.cs`.
- Spec deltas for `interaction-inventory`, `visual-parity-capture`, `parity-contracts` and
`interaction-discovery`.

**About the trial**
The stored inventory shows no effects on the options dialog's `Load`, the build method dialog's
`Load` or the two openers. It predates `writes`, so it cannot show what they write. I did not trace
everything the build method opener calls after its dialog closes. If that reaches a write, that
dialog would not be added, but the options dialog still would.
```

## Capabilities

- `interaction-discovery`: see `specs/interaction-discovery/spec.md`.
- `interaction-inventory`: see `specs/interaction-inventory/spec.md`.
- `parity-contracts`: see `specs/parity-contracts/spec.md`.
- `visual-parity-capture`: see `specs/visual-parity-capture/spec.md`.

## Impact

- `contracts/examples/parity-cases.example.json`
- `contracts/generated/csharp/CaptureTiming.g.cs`
- `contracts/generated/csharp/ParityCases.g.cs`
- `contracts/generated/typescript/parity-capture-timing.ts`
- `contracts/generated/typescript/parity-cases.ts`
- `contracts/schemas/parity-capture-timing.schema.json`
- `contracts/schemas/parity-cases.schema.json`
- `parity/src/Parity.Capture/Execution/SideExecutor.cs`
- `parity/src/Parity.Capture/Interop/NativeMethods.cs`
- `parity/src/Parity.Capture/Program.cs`
- `parity/src/Parity.Capture/Timing/TimedAppSession.cs`
- `parity/src/Parity.Capture/Timing/TimingRecorder.cs`
- `parity/src/Parity.Capture/Ui/AppSession.cs`
- `parity/src/Parity.Capture/Ui/AppUiDriver.cs`
- `parity/src/Parity.Capture/Ui/DialogCloser.cs`
- `parity/src/Parity.Capture/Ui/IAppSession.cs`
- `parity/src/Parity.Capture/Ui/IDialogWindows.cs`
- `parity/src/Parity.Capture/Ui/Win32DialogWindows.cs`
- `parity/src/Parity.Cases/ActionExpander.cs`
- `parity/src/Parity.Cases/CloseDialogAction.cs`
- `parity/src/Parity.Cases/ParityCase.cs`
- `parity/tests/Parity.Hosted.Tests/CloseDialogWindowTests.cs`
- `parity/tests/Parity.Tests/CloseDialogTests.cs`
- `parity/tests/Parity.Tests/Fakes/FakeDialogDesktop.cs`
- `parity/tests/Parity.Tests/Fakes/ScriptedUiDriver.cs`
- `parity/tests/Parity.Tests/SideExecutorTests.cs`
- `workflow/src/discovery/job-schemas.ts`
- `workflow/src/discovery/plan-validator.ts`
- `workflow/src/discovery/plan-vocabulary.ts`
- `workflow/src/discovery/scenario-action.ts`
- `workflow/src/discovery/targets.ts`
- `workflow/src/inventory/call-graph.ts`
- `workflow/src/inventory/coverage-manifest.ts`
- `workflow/src/inventory/dialog-reach.ts`
- `workflow/src/inventory/reach.ts`
- `workflow/src/inventory/source-inventory-document.ts`
- `workflow/src/inventory/source-inventory.ts`
- `workflow/tests/menu-dialogs.test.ts`
