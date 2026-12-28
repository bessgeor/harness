# Design

The plan it was written from:

```text
Case file (contracts/schemas/parity-cases.schema.json and its example): add two action types that
use only existing fields. `pointerClick` takes control and, for a tree view, item: one press of the
primary mouse button on that node; without item it presses the middle of a picture. `doubleClick`
takes control and item: a double press on that node of a tree view or row of a list box or list
view. Neither the control nor an empty item is accepted with '=' or blank text; an item may hold
'='. Describe both in the CaseAction text, with when they fail. Add both to the operations of
parity-capture-timing.schema.json. Existing actions, cases and stored files keep their meaning.
Parity.Cases: add PointerClickAction (item optional) and DoubleClickAction records. Describe() gives
`pointerClick:<control>`, `pointerClick:<control>=<item>` and `doubleClick:<control>=<item>`. Map
them in ActionExpander.Map and Wire.
Parity.Capture, finding the row: add an interface for what a press reads of the windows, and its
Win32 implementation. Find the control with ControlFinder in the active window, inside
Win32HoverWindows.KeepingPixels. Ask the native control for its rows, not UI Automation, because UI
Automation can give a place in either pixels of a scaled window. Tree view: walk the nodes with
TVM_GETNEXTITEM and read texts with TVM_GETITEMW through AppMemory, with the structure laid out for
32 and 64 bit as CurrentTimeLists does for LVITEM. List box: LB_GETCOUNT, LB_GETTEXT,
LB_GETITEMRECT. List view: the first column with LVM_GETITEMTEXTW, and LVM_GETITEMRECT for the
label. Compare texts exactly; of several equal rows take the first, as selectItem does. A missing
row fails as NoItem, any other kind of control as WrongType.
Parity.Capture, the point: bring the row into view (TVM_ENSUREVISIBLE, LB_SETTOPINDEX,
LVM_ENSUREVISIBLE), then read its rectangle again. Place it on the screen with the scale used by
TreeNodeArea.OnScreen, generalizing that class and its failure text without changing what hover
does. Take the middle of the part of the label that lies inside the client area. For a picture, take
the first control of the name whose middle is inside the active window and is reached, as
HoverActions.Start does. Refuse the press when the point is outside the active window's visible
bounds, when WindowFromPoint there is not the control or its child, or when the control's own hit
test (TVM_HITTEST, LB_ITEMFROMPOINT, LVM_HITTEST) does not give the wanted row. No press may ever
reach a window that is not the app's.
Parity.Capture, the input: add a mouse INPUT structure of the same size as the keyboard one and a
second SendInput entry in NativeMethods.cs. Put the press behind a small interface so that tests can
fake it. Send down and up, or down, up, down, up, in ONE SendInput call, so that no move can come
between them and no drag starts. Fail when fewer events were sent. Honour swapped mouse buttons
(GetSystemMetrics SM_SWAPBUTTON), so that the primary button is pressed. Before the press, let the
system's double-click time pass since the last press, so two actions never merge into one double
click. Do not press while a mouse button is held down; report that as a PointerException.
Parity.Capture, PointerActions (new class, composed in Program.cs and passed through AppUiDriver to
AppSession): before the press, activate the window as AppSession.Hover does, move the pointer to the
point, then check EnsureAt, that the app's window is the foreground window, and the reach of the
point again directly before pressing. Afterwards always move the pointer back to its parking spot,
also after a failure, and wait until no tooltip with a text is left, so the next capture differs
only by what the press did. Somebody moving the mouse stays a PointerException, which already runs
the side again.
Parity.Capture, what counts as done: SendInput returns before the app has handled the press, so poll
with a timeout, then settle. pointerClick with an item: the node must not be the selected one before
(else NoChange) and must be the selected one afterwards. pointerClick without an item, and
doubleClick: the active window must have changed, because a dialog opened, closed or was replaced;
otherwise fail with NoChange. When a press without that effect opened a pop-up menu, close it with
Escape before failing, using IControlAccess.WatchWindows. Do not use DialogSafeCaller to keep a
call, as none stays open.
Add PointerClick and DoubleClick to IAppSession, AppSession (through LeftActing, so a shown hover or
menu ends first), TimedAppSession, TimingRecorder and SideExecutor.Perform, and to the
ScriptedUiDriver fake.
Reach (new file workflow/src/inventory/pointer-proofs.ts): export one function that tells whether a
pointer action proves a binding of a class. It is true for a direct binding (target set, member
null) of a declared, not windowless control when it is DoubleClick on a TreeView, ListBox or
ListView, MouseDown on a TreeView, or Click on a PictureBox whose binding opens a class. Everything
else stays out: labels, imgLink, tool strip items, ColumnClick and the check events. Do NOT put this
into isProvable or analyzeReach: the set of reachable classes, the unsafe bindings and what
checkScope accepts must stay exactly as they are.
Manifest (coverage-manifest.ts): add both types to actingTypes and to provedKeys. pointerClick with
an item proves only MouseDown of the tree view, pointerClick without one only Click of the picture,
doubleClick only DoubleClick, each only when the function above says so. The existing rules stay:
the capture right before must match the control in exactly one class, the first capture after it
compares it, and one with a tooltip or menu over it proves nothing. Message boxes in the next
capture count as for the other acting actions.
Coverage (screen-coverage.ts): blockerOf also returns null when the new function accepts the binding
and its status is not deferred. No other item may change its reason.
Discovery targets (targets.ts): accept these bindings as handler targets beside isProvable. Mind the
line `if (!isProvable(item, interaction))`, which looks up a menu route: a pointer binding has none
and must take its own branch. Give such a target a `proof` text with the exact action: a capture,
then for example a doubleClick with control lstGear and the text of a row as item, then a capture.
Say that the row must exist, that a tree node must not be selected yet for pointerClick, and that
these actions do use the mouse, whatever else is said about what a scenario cannot do.
Discovery vocabulary (plan-vocabulary.ts): add pointerClick (TreeView, PictureBox) and doubleClick
(TreeView, ListBox, ListView) to actingTypes. The vocabulary already lists each control's type and
bindings, so sealed vocabularies stay readable and need no new field.
Discovery plans (job-schemas.ts, scenario-action.ts, plan-validator.ts): add both to
planActionTypes, ScenarioActionSchema, planActions, raisedEvents and controlActions. Say in the
answer schema's description when to use them; the pinned texts rank-v7 and scenario-v6 and their
versions must not change. A plan may use them only on a control that has the binding they prove.
pointerClick needs item on a tree view and takes none on a picture. raisedEvents lists everything a
press can raise: focus, mouse enter, move and leave, MouseDown, MouseUp, Click, MouseClick, node
click, item drag, expand, selection events, and for doubleClick also DoubleClick, MouseDoubleClick
and the node double click. A plan is forbidden when any raised binding is unsafe.
Plan states (rule `acting`): a doubleClick or picture click whose binding opens classes may lead
into them. A doubleClick whose binding has `closes` leaves the dialog exactly as a click on its OK
button does, including a message box or another form that follows. Both keep textReasons for the
item's length.
Specs: change the requirements of visual-parity-capture, parity-contracts, interaction-inventory,
interaction-discovery and coverage-goal that this touches. Correct the sentence that no action but
hover moves the pointer, and the summary of ControlActions only if it becomes wrong. State the
failures, the return of the pointer and what stays out.
```

Its reason:

```text
This is the largest group of items that one reviewable change can bring without a person's decision.
It needs something new from the capture tool, so the unchanged tool fails the trial, as it must.

Alternatives weighed:
- Dialogs such as frmOptions (251 controls) and frmMetatype are more items. checkScope refuses a
class that is deferred with "no case opens it" once it becomes reachable, and only a person may
change scope.json.
- Context menus that cannot be told (119 controls, 36 Opening, many Click) are also more. They need
a sound static flow over the node menu assignments (ContextMenuStrip is assigned 241 times in the
source, partly through helper classes). A change in TypeScript alone could not pass the trial.
- Keys (36 KeyDown, 10 KeyUp) bring 46 items and are the natural next ability.

Left out of items on purpose:
- The three imgLink pictures: their click shows a context menu that cannot be told.
- SkillControl.lblSkillName only moves the focus, which a capture normalizes away. The handler of
frmSelectCyberware.lblCategory is empty.
- ColumnClick, the check events of treFoci, drag and drop, and the recent-file items of frmMain.
- DoubleClick in frmMetatype, frmSelectCyberwareSuite and frmSelectPACKSKit, whose classes are
deferred.
- All lbl*Source clicks, which start a process and stay unsafe.

Not verified: only files were read; no code, test or app was run. That both apps' trees and lists
answer the standard Win32 messages with their row texts follows from WinForms and from what the
hover and CurrentTimeLists code already does; the hosted test and the trial must confirm it. I did
not check that a fixture shows each of the 55 items. A notes picture counts only where one class
with an imgNotes is on screen, since matchedControl refuses two.
```

What its tests show:

```text
workflow/tests/pointer-actions.test.ts, on small inventories and recorded-like trees:
- doubleClick between two captures proves DoubleClick and nothing else; pointerClick on a node
proves MouseDown only; a picture click proves Click only when its binding opens a class.
- Nothing is proved when the action failed, when the capture before is missing, when two classes on
screen have the control, or when a tooltip or menu lies over the capture after it.
- The reachable classes, the unsafe bindings and checkScope's result are the same as without the
ability, also when a DoubleClick opens a deferred class.
- blockerOf no longer lists the new bindings; imgLink, labels, tool strip items, ColumnClick and
deferred bindings keep their reason.
- targets.ts gives each new handler target its exact action in `proof` and does not fail for the
missing menu route.
- The validator accepts both actions, follows a dialog that a double click opens or closes, and
refuses a wrong control type, a missing or superfluous item, a control without the binding and any
unsafe binding. vocabularyGaps is empty, and the registry's action schema reads both actions.

parity/tests/Parity.Tests/PointerActionsTests.cs, with fakes and no window or input:
- The expander's fields, refusals and descriptions.
- Order: activate, move, check, press once, wait for the effect, return the pointer.
- No press when the point is covered, outside the window, off the wanted row, when another window is
in front or when somebody moved the mouse.
- NoChange for a node that is already selected or not selected afterwards, and for a double click
after which the same window is active.
- The pointer is returned after every failure, and an opened pop-up menu is closed.

parity/tests/Parity.Hosted.Tests/PointerInputTests.cs, with windows of its own:
- In a tree view, a list box and a list view with rows out of view, the named row is brought into
view and hit.
- pointerClick raises exactly one MouseDown and no DoubleClick or drag, and selects the node.
- doubleClick raises exactly one DoubleClick, also when its handler opens a modal dialog or closes
its own.
- Two actions in a row on one node never merge into a double click.
- A picture whose click opens a dialog succeeds; one that does nothing fails.
```
