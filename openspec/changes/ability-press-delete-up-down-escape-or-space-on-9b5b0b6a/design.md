# Design

The plan it was written from:

```text
Contract: in contracts/schemas/parity-cases.schema.json add `pressKey` to CaseActionType and
describe it in CaseAction and in `item`. It uses `control` and `item`, where item is exactly one of
Delete, Up, Down, Escape and Space. No new field, no chord, no other key. State what each key is for
and what makes it fail (see the steps for the capture tool). Add the operation `pressKey` to
contracts/schemas/parity-capture-timing.schema.json and one use to
contracts/examples/parity-cases.example.json. Do not write contracts/generated/. Existing case files
keep their meaning.
Parity.Cases: add PressKeyAction(string Control, string Key) described as
`pressKey:<control>=<key>`, like DoubleClickAction, and the closed set of the five key names. In
ActionExpander.cs map it with the same checks as AllowPointer (control not blank and without '='),
refuse every other key name with a message that lists the five (compare ordinally), and add the wire
name. Add the type to the acting actions in ParityCase.cs.
Parity.Capture, wiring: add PressKey(string control, string key) to IAppSession, AppSession,
TimedAppSession and TimingRecorder, and the case to SideExecutor.cs. In AppSession take
LeftActing(), then WaitForStableBounds(), then call the new class; register that class in
Program.cs. Add the missing virtual keys (Delete 0x2E, Up 0x26, Down 0x28, Space 0x20) and tree
messages to NativeMethods.cs. Leave the behaviour of KeyboardInput.Press for its present callers
unchanged.
Parity.Capture, new class Ui/KeyActions.cs, built like PointerActions: interfaces and a TimeProvider
in the constructor, an injectable Sleep, an effect timeout of 5 s and a poll of 50 ms. Put focus,
foreground, held keys, reading the state and the press behind small interfaces, so that unit tests
use fakes. Order: activate the active window; find the control and refuse a wrong type with
WrongType (Delete and Space only on a tree view, Up, Down and Escape only on an edit box); refuse a
tree without a selected node with NoItem before the focus is given, as a tree selects its first node
when it gets the focus; give the focus through context.Caller.Run as other calls that can open a
dialog do; read the state before the press.
Directly before the press check that the active window is still the same and in the foreground, that
the control itself has the keyboard focus, and that no Shift, Ctrl, Alt or Windows key and no other
of the five keys is held down. When one check fails, press nothing and fail with a message that says
so. Then send one key down and one key up together, exactly once; never repeat a press. The input is
only queued, so no caller thread is blocked by a dialog that the handler opens.
The press must have an effect, waited for up to the timeout, else the action fails with
ActionFailureKind.NoChange. Delete: another window of the app is active, or the tree's number of
items or its selected node changed (TVM_GETCOUNT and TVM_GETNEXTITEM with TVGN_CARET need no memory
in the other process). Space: another window is active, or the state image of the node that was
selected changed (TVM_GETITEMSTATE with the state image mask). Up and Down: the selection of a list
box, list view or tree view of the same window changed, read through the selection pattern of those
controls and not by going through all their rows; a changed window is a failure here. Escape:
another window is active. A caret that moved or a changed focus is no effect. A pop-up menu the
press opened is closed as PointerActions does. Then call context.Settle().
New file workflow/src/inventory/key-proofs.ts beside pointer-proofs.ts: keysOf(item, interaction)
returns the keys that prove a binding, or an empty list. KeyDown of a TreeView: Delete. KeyDown of a
TextBox: Escape when the binding closes its form, else Up and Down. KeyUp of a TextBox: Up only, as
the handlers do nothing on another key. BeforeCheck and AfterCheck of a TreeView: Space. Only direct
bindings (member null) of a control that is a window. It is not part of isProvable or analyzeReach
and does not change the scope, reachable classes or unsafe bindings; say why in the comment as
pointer-proofs.ts does.
workflow/src/inventory/coverage-manifest.ts: add pressKey to actingTypes, so that it also counts as
an action that changes the app, and prove keys in provedKeys only where keysOf names the pressed
key. The existing rules stay: performed, the capture right before matched the control in exactly one
class, no tooltip or menu over the compared capture. KeyDown and BeforeCheck need no more than that.
KeyUp and AfterCheck count only when the capture right after the action, with only wait and waitFor
between, exists, matched the same control in the same class and shows no message box: otherwise the
key can have gone up in another window, or the check can have been cancelled. Do not infer
AfterCheck from an answered question. Message boxes in that next capture prove prompts of the
bindings proved, as now.
workflow/src/coverage/screen-coverage.ts: blockerOf also returns null when keysOf is not empty.
Lower no goal and set nothing aside. KeyDown, KeyUp or check bindings on other control types keep
the reason `a case cannot do it: <event>`.
workflow/src/discovery/targets.ts: treat bindings with keys as provable, as with pointerAction, and
add an exact proof text for each kind: a capture, then a pressKey with the control and the key as
item, then a capture. For Delete and Space say that a node must be selected first, for Delete that
it must be a node below the root nodes, for Up and Down that the list or tree beside the search box
must have rows, for KeyUp that the key is Up, for AfterCheck that no message box may show after the
press, so a node whose check asks a question proves BeforeCheck and the message only. End with the
sentence that pressKey does press keys, whatever is said elsewhere. Extend the comments of `proof`
and computeTargets. Bindings with keys must not fall into the branch that looks up a menu route.
workflow/src/discovery/plan-vocabulary.ts and scenario-action.ts: add pressKey to actingTypes with
TreeView and TextBox, and its strict object with control and the enum of the five keys to
ScenarioActionSchema. workflow/src/discovery/job-schemas.ts: add pressKey to planActionTypes and a
pressKey description to the `type` field of PlanActionSchema, as pressDescription does. Leave the
versioned prompt texts and their versions (rank-v7, scenario-v6) alone.
workflow/src/discovery/plan-validator.ts: add pressKey with the fields control and item to
planActions, controlActions, raisedEvents and the acting rule (item missing counts as lacksText). It
raises the focus events, PreviewKeyDown, KeyDown, KeyPress and KeyUp, and with Space also
BeforeCheck and AfterCheck. Refuse a key that is not one of the five, a key that does not fit the
control type, and a control without a binding that this key proves; keep that rule in step with
key-proofs.ts. An unsafe binding forbids the plan as for other actions. Only Escape can close: when
a raised binding closes its form, go back to the window below, as for a double click. Message boxes
and opened forms follow from the raised bindings, so answerMessageBox is allowed after Delete or
Space.
Check every other place that lists the actions by searching for doubleClick in workflow/src,
parity/src and contracts, and extend it. Add the text for the specs in the form the earlier
abilities used. Write no absolute path, machine name or user name anywhere, and keep the added lines
free of the texts the program refuses, also in comments.
```

Its reason:

```text
One new action, pressKey, brings 51 of the bindings out of reach and 3 messages, in a change that
fits the size limit and follows the pattern of pointerClick and doubleClick. The handlers were read:
the trees react to Delete only, the search boxes to Up and Down only (their KeyUp to Up only), and
the notes box to Escape only. Five keys are therefore enough, and no general keyboard input is
needed.

Larger groups were not taken:
- The options dialog and the metatype dialog need a change of the scope file, which this change may
not touch and a person decides. The action that opens them, invokeMenu, exists already.
- The context menus that cannot be told apart need a data-flow analysis of the app's source and no
change of the capture tool.
- Left out on purpose: DropDown (an open list would cover the capture), ColumnClick, drag and drop,
and the recent-file items.

frmCareer.treFoci.AfterCheck is not among the items. In career mode a check or uncheck of a normal
focus asks a question first, and the recorded UI tree holds no checked state, so usually no capture
shows that the check went through. frmOptions.treSourcebook.BeforeCheck stays out with its dialog.

This rests on reading the source and the coverage. Nothing was built, tested or run.
```

What its tests show:

```text
New workflow/tests/key-actions.test.ts, with a small inventory and recorded trees made in the test,
no desktop, network or model:
- keysOf for each kind of binding, and an empty list for a list box, a binding with a member and a
control without a window.
- The manifest proves KeyDown of a tree by Delete when the next capture shows a message box, and
proves that prompt.
- It proves nothing for a failed press, for a key that is not the binding's, without a capture right
before, when the control matched in two classes, or when a tooltip or menu lies over the compared
capture.
- KeyUp is proved by Up and not by Down, and not when the next capture is of another window.
- Space proves BeforeCheck with a message box shown but not AfterCheck, and both when the tree is
shown again without one.
- screen coverage no longer blocks such bindings and still blocks KeyDown on another control type.
- targets carry the proof texts; reachable classes and unsafe bindings are the same as without the
new file.
- The plan validator accepts Delete on a tree, Up in a search box and Escape in a dialog that
closes. It refuses an unknown key, a key on the wrong control type, a control without such a
binding, an unsafe binding and Escape on the case's own form.
- vocabularyGaps is empty and the scenario schema takes the action.

New parity/tests/Parity.Tests/KeyActionsTests.cs (class KeyActionsTests) with fakes in Fakes/, no
window and no input:
- The expander maps the action and refuses missing fields, a blank control, '=' in the control and
any other key, such as Enter or `delete`.
- Its description is `pressKey:treSpells=Delete`, and the case counts as acting.
- Each key succeeds on its own effect and fails with NoChange when nothing changes within the
timeout.
- Nothing is pressed when the control type is wrong, no node is selected, the focus or the
foreground is lost, the active window changed while the focus was given, or a modifier is held.
- Exactly one press is sent. Up and Down fail when another window becomes active.
- ScriptedUiDriver gets the new member; existing tests keep their assertions.

New parity/tests/Parity.Hosted.Tests/KeyInputTests.cs (class KeyInputTests) with forms of its own:
- Delete in a tree raises KeyDown with that key once and removes the node.
- Space toggles a node of a tree with check boxes, and a cancelled check without a dialog fails with
NoChange.
- Up and Down in a text box move the selection of a list, and KeyUp is raised once.
- Escape closes a dialog.
- A handler that opens a dialog on Delete does not block the action.
```
