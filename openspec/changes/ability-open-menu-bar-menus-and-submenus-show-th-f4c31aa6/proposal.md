# Open menu bar menus and submenus, show them and invoke their items

Origin: evolution

## Why

The coverage goal counts things that no case of the loop could reach. What the program could not do:

```text
No case can open a menu of the menu bar, or a submenu of a context menu. The only menu action is
`contextMenu`. In UiaControlAccess.OpenContextMenu it presses the context menu key on a control, and
UiaContextMenu.Read (TopItems) keeps the opened menu's own items and leaves out submenus.

Evidence in coverage.json, outOfReach:
- 163 controls have "no window of its own". Among them are the drop-downs of the menu bar and the
items of the two submenus tsVehicleAddSensor and tsVehicleAddWeapon on both character forms.
- 12 bindings are "a case cannot do it: DropDownOpening".
- 139 bindings are "a case cannot do it: Click". 14 of them are the vehicle submenu items; others
are items of the Edit and Special menus.
- 48 messages are "A case cannot do any action that shows it."; at least 8 of them are shown only by
such items or by others that are out of reach too.

Places in the code:
- workflow/src/inventory/reach.ts: menuItemsByText and toldMenus know only items whose parent is a
context menu, and isProvable accepts no DropDownOpening.
- workflow/src/inventory/tree-matching.ts: isWindowless makes every ToolStripMenuItem windowless.
- workflow/src/coverage/screen-coverage.ts: `noWindow`.
- workflow/src/discovery/prompts.ts tells the jobs that a scenario cannot open the main menu.
```

## What Changes

```text
Adds two case actions, `openMenu` and `invokeMenu`, for menu-bar menus and submenus of context
menus. Each takes a `control` (a menu strip or a control with a context menu) and an `item` path of
texts joined with ' > '.

**Capture tool**
- Opens menus without the pointer or Alt, reading items through MSAA.
- `openMenu` pictures every open menu where it stood, adds one Menu node per menu to the next
capture's tree and invokes nothing.
- `invokeMenu` clicks the last item of the path.
- Both fail on a missing, ambiguous, disabled or off-screen item, on a menu that does not open or
stays open, and on the wrong kind of item. Whatever was opened is closed first.
- `contextMenu` keeps its tree and picture as before.

**Inventory and coverage**
- The inventory records drop-downs, merge actions, items whose text the code writes and tag texts,
all as optional fields.
- One function resolves a path through the merged menu strip and context menus. It gives nothing
when the text or the form is ambiguous.
- The File menu stays untold, because it lists recent files.
- The DropDownOpening of a told drop-down and the Click of a told item become provable. This makes
no deferred class reachable.
- Coverage counts a menu only from matching captures right before and after the action.

**Discovery**
- The vocabulary gains the menu bar and submenus, and the validator and answer schema accept both
actions.
- Targets carry the exact action in their `proof` text. Unsafe items, items right on the strip and
the File menu stay out.

Includes spec deltas, `menu-paths.test.ts`, `MenuPathTests.cs` and the hosted `MenuBarTests.cs`.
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
- `contracts/generated/csharp/UiTree.g.cs`
- `contracts/generated/typescript/parity-capture-timing.ts`
- `contracts/generated/typescript/parity-cases.ts`
- `contracts/schemas/parity-capture-timing.schema.json`
- `contracts/schemas/parity-cases.schema.json`
- `contracts/schemas/parity-ui-tree.schema.json`
- `parity/src/Parity.Capture/Execution/SideExecutor.cs`
- `parity/src/Parity.Capture/Interop/IAccessible.cs`
- `parity/src/Parity.Capture/Timing/TimedAppSession.cs`
- `parity/src/Parity.Capture/Timing/TimingRecorder.cs`
- `parity/src/Parity.Capture/Ui/AccessibleMenuItem.cs`
- `parity/src/Parity.Capture/Ui/AppSession.cs`
- `parity/src/Parity.Capture/Ui/ControlActions.cs`
- `parity/src/Parity.Capture/Ui/IAppSession.cs`
- `parity/src/Parity.Capture/Ui/IContextMenu.cs`
- `parity/src/Parity.Capture/Ui/IControlAccess.cs`
- `parity/src/Parity.Capture/Ui/IMenuStrip.cs`
- `parity/src/Parity.Capture/Ui/OpenMenus.cs`
- `parity/src/Parity.Capture/Ui/SessionMenu.cs`
- `parity/src/Parity.Capture/Ui/TooltipPicture.cs`
- `parity/src/Parity.Capture/Ui/UiaContextMenu.cs`
- `parity/src/Parity.Capture/Ui/UiaControlAccess.cs`
- `parity/src/Parity.Capture/Ui/UiaMenuStrip.cs`
- `parity/src/Parity.Cases/ActionExpander.cs`
- `parity/src/Parity.Cases/InvokeMenuAction.cs`
- `parity/src/Parity.Cases/MenuPath.cs`
- `parity/src/Parity.Cases/OpenMenuAction.cs`
- `parity/src/Parity.Cases/ParityCase.cs`
- `parity/tests/Parity.Hosted.Tests/MenuBarTests.cs`
- `parity/tests/Parity.Tests/Fakes/FakeControlAccess.cs`
- `parity/tests/Parity.Tests/Fakes/ScriptedUiDriver.cs`
- `parity/tests/Parity.Tests/MenuPathTests.cs`
- `parity/tests/Parity.Tests/SideExecutorTests.cs`
- `workflow/src/coverage/screen-coverage.ts`
- `workflow/src/discovery/job-schemas.ts`
- `workflow/src/discovery/plan-validator.ts`
- `workflow/src/discovery/plan-vocabulary.ts`
- `workflow/src/discovery/registry-document.ts`
- `workflow/src/discovery/targets.ts`
- `workflow/src/inventory/coverage-manifest.ts`
- `workflow/src/inventory/designer-parser.ts`
- `workflow/src/inventory/menu-paths.ts`
- `workflow/src/inventory/reach.ts`
- `workflow/src/inventory/source-inventory-document.ts`
- `workflow/src/inventory/source-inventory.ts`
- `workflow/src/inventory/tree-matching.ts`
- `workflow/tests/menu-paths.test.ts`
