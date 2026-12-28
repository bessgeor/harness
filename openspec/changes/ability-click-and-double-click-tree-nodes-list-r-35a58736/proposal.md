# Click and double-click tree nodes, list rows and pictures with the mouse

Origin: evolution

## Why

The coverage goal counts things that no case of the loop could reach. What the program could not do:

```text
No case action presses a mouse button. ControlActions.cs acts "never with the pointer": click uses
UI Automation's invoke or toggle pattern, selectItem its selection pattern, and hover only moves the
pointer. NativeMethods.cs has SendInput for keys only. So a handler that only the mouse raises never
runs. reach.ts (eventsByType) knows only AfterSelect for a TreeView, only selection events for a
ListBox or ListView, and nothing for a PictureBox. blockerOf in screen-coverage.ts therefore reports
"a case cannot do it".

55 bindings in outOfReach need exactly this, and none of them is marked unsafe:
- 26 DoubleClick on trees and lists. In the selection dialogs, double-clicking a row accepts it. In
the character forms it edits a lifestyle, an expense, a calendar week or an improvement.
- 25 MouseDown on the trees of frmCareer and frmCreate. TreeView_MouseDown selects the node under
the pointer.
- 4 Click on the notes picture of ContactControl, PetControl, PowerControl and SpiritControl, which
opens frmNotes.
```

## What Changes

```text
Adds two case actions, pointerClick and doubleClick, which press the primary mouse button on a tree
node, a list box or list view row, or a picture.

Contracts and cases: both action types use the existing control and item fields. The capture-timing
operations include them, and Parity.Cases has records, descriptions and expander mapping for them.

Capture tool: it finds the row through the native control's own messages, scrolls it into view, and
checks that the mouse reaches that row in the app's foreground window. It sends the press as one
SendInput call, honouring swapped buttons and keeping the double-click time between actions. The
pointer position is the last check before the press and is checked again right after. The pointer
then returns to the title bar.

Failures: an action fails when nothing happened, meaning the node was not selected or the active
window did not change, and any pop-up menu the press opened is closed. Without item, only a picture
is pressed. Labels, links, buttons, text boxes and filled panels are refused with wrong-type; an
empty panel or self-drawn control cannot be told from a picture.

Workflow: a new inventory/pointer-proofs.ts says which bindings a pointer action proves (tree and
list DoubleClick, tree MouseDown, a picture Click that opens a class). The coverage manifest, the
blockers, discovery targets, vocabulary, plan schema and validator use it. Reachable classes, unsafe
bindings and checkScope are unchanged.

Tests and specs: added workflow/tests/pointer-actions.test.ts, PointerActionsTests with a fake
desktop, hosted PointerInputTests with real controls, and spec deltas. New since the review: tests
for a mouse moved during the last hit test or during the press, and for refusing a label, a button
and a filled panel.

Not compiled or run by me.
```

## Capabilities

- `coverage-goal`: see `specs/coverage-goal/spec.md`.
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
- `parity/src/Parity.Capture/Ui/CurrentTimeLists.cs`
- `parity/src/Parity.Capture/Ui/IAppSession.cs`
- `parity/src/Parity.Capture/Ui/IPressWindows.cs`
- `parity/src/Parity.Capture/Ui/IPrimaryButton.cs`
- `parity/src/Parity.Capture/Ui/PointerActions.cs`
- `parity/src/Parity.Capture/Ui/PrimaryButton.cs`
- `parity/src/Parity.Capture/Ui/TreeNodeArea.cs`
- `parity/src/Parity.Capture/Ui/Win32PressWindows.cs`
- `parity/src/Parity.Cases/ActionExpander.cs`
- `parity/src/Parity.Cases/DoubleClickAction.cs`
- `parity/src/Parity.Cases/ParityCase.cs`
- `parity/src/Parity.Cases/PointerClickAction.cs`
- `parity/tests/Parity.Hosted.Tests/PointerInputTests.cs`
- `parity/tests/Parity.Tests/Fakes/FakePressDesktop.cs`
- `parity/tests/Parity.Tests/Fakes/ScriptedUiDriver.cs`
- `parity/tests/Parity.Tests/PointerActionsTests.cs`
- `parity/tests/Parity.Tests/SideExecutorTests.cs`
- `workflow/src/coverage/screen-coverage.ts`
- `workflow/src/discovery/job-schemas.ts`
- `workflow/src/discovery/plan-validator.ts`
- `workflow/src/discovery/plan-vocabulary.ts`
- `workflow/src/discovery/scenario-action.ts`
- `workflow/src/discovery/targets.ts`
- `workflow/src/inventory/coverage-manifest.ts`
- `workflow/src/inventory/pointer-proofs.ts`
- `workflow/tests/pointer-actions.test.ts`
