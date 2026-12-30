# Design

The plan it was written from:

```text
FILES TO LEAVE ALONE. Do not change `analyzeReach` or `checkScope`, and do not edit
workflow/tests/app-inventory.test.ts or workflow/tests/project-goals.test.ts. Both tests read the
app's own source, and a changed test runs against the sample project, which has none; that ended the
earlier attempt. app-inventory.test.ts asserts only `checkScope(...).reachable`, so it stays true.
The menu-paths, key-actions, pointer-actions, inventory-call-graph and inventory-scope tests pin
both functions and must pass unedited. Say in the summary that 'stays deferred' in
app-inventory.test.ts is about the scope check, and that the manifest adds the dialogs that menu
paths open.
WRITE FACTS, in workflow/src/inventory/call-graph.ts. Add a method to `CodeIndex` that says what a
handler writes: `registry`, `files`, both or neither. Walk with the existing `walk(start,
"unambiguous")`. A method body writes the registry when it names `Registry` or `RegistryKey` and
calls `SetValue`, `DeleteValue`, `DeleteSubKey` or `DeleteSubKeyTree`; reading a value is no write.
It writes files when it uses `FileMode.Create`, `CreateNew`, `OpenOrCreate`, `Append` or `Truncate`,
a writing, copying, moving or deleting member of `File`, `Directory.CreateDirectory`, `Delete` or
`Move`, or creates a `StreamWriter`. Do NOT add these to `effectTypes`, `effectMembers` or
`effectOrder`: bindings that cases cover today would turn unsafe. State in the doc comment that a
call whose name several classes define is not followed, and why.
WRITE FACTS IN THE INVENTORY, in source-inventory-document.ts and source-inventory.ts. Add one
optional top-level field to `SourceInventorySchema`, for example `writes`: a record from binding ID
to the sorted list of what it writes, holding only bindings that write something.
`buildSourceInventory` always sets it, also when it is empty. An older stored inventory has no such
field, and that absence must mean 'not known', never 'writes nothing'. Keep `schemaVersion` 5, so
stored inventories stay readable. Do not put the field on interactions, where existing tests compare
whole objects.
NEW MODULE workflow/src/inventory/dialog-reach.ts. Export a function that takes the result of
`checkScope`, the inventory and the scope and returns an extended `ReachAnalysis`. Without `writes`
in the inventory it returns its input unchanged. A deferred class that is not reachable yet MAY OPEN
when both hold: (a) its scope reason says only that cases do not open it, that is, it matches 'no
case opens it' or 'open no menu'; (b) none of its own form events (`target === null`: Load, Shown,
Activated, FormClosing, FormClosed and so on) has an effect or a write. (b) keeps the updater
closed, whose opener has no effect but whose Load reaches the network. Compare with the scope's
reasons only; name no form of the app.
OPENERS, in the same module. An opener is a `Click` binding of an active or reachable class that no
event deferral covers, whose `<Class>.<item>` is in `menuPathProofs(inventory).invocable`, that has
no effect and no write, and whose EVERY opened class is active, already reachable or may open. If
one class it opens stays closed, it opens nothing at all; this keeps 'New Window', which also opens
the metatype and settings dialogs, as it is. Each class opened this way becomes reachable, with the
sorted IDs of its openers as entries. One pass is enough: a dialog opened this way opens no further
deferred class.
UNSAFE REASONS, in the same module. Compute them again for the live bindings of all active and
reachable classes, by the rules of `analyzeReach` and with the larger set: `unsafe: <effects>`, else
`unsafe: opens <classes that stay closed>`. For the classes this step opened, and only for those, a
binding with a write is `unsafe: writes the registry`, `unsafe: writes files`, or both. The prefix
must stay `unsafe: `, because `buildPlanVocabulary` looks for it. Reuse helpers of reach.ts by
exporting them where that avoids a copy; their behaviour must not change.
MANIFEST, in workflow/src/inventory/coverage-manifest.ts. In `buildCoverageManifest` pass the result
of `checkScope` through the new function; nothing else calls it. Class scope `reachable`, entries,
controls, bindings and tooltips then follow from the existing code, and so do targets, vocabulary,
tab texts and the coverage's out-of-reach reasons. Add `closeDialog` to `changesTheApp`, so that a
tab proof never spans it. `closeDialog` proves no binding, control or message by itself: do not add
it to `actingTypes` and create no proof for it.
CONTRACTS. In contracts/schemas/parity-cases.schema.json add `closeDialog` at the end of the action
enum. Describe it: it takes no field, closes the active dialog without a button as Alt+F4 does, and
fails when the active window is the main window or a message box, or when the dialog stays active.
Add it to the operation enum of contracts/schemas/parity-capture-timing.schema.json as
`closeDialog`; `close` already exists there and means the end of the app. Add an example action to
contracts/examples/parity-cases.example.json. Do not write contracts/generated/.
CASE MODEL, in parity/src/Parity.Cases. Add `CloseDialogAction` with `Describe()` giving
`closeDialog`, modelled on `SaveReloadAction`. In ActionExpander.cs expand it with `Allow(action,
location)`, so any field is refused, and add its name to the name switch. Add it to the acting
actions in ParityCase.cs.
CAPTURE TOOL, in parity/src/Parity.Capture/Ui. Add a class `DialogCloser` over a small interface
that a fake can stand in for: is this window a message box (class `#32770`), send it the close
message, is it still open (exists and is visible). Its method takes the `ActionContext` and the main
window's handle. The active window must not be the main window and must not be a message box;
otherwise fail with `ActionFailureKind.WrongType`, for a message box naming `answerMessageBox`, and
send nothing. Then send WM_CLOSE through `context.Caller.Run("closeDialog", ...)` and
`context.Settle()`. Wait, with a limit, until the dialog is no longer open or another window is
active. If the same dialog is still the active window, fail with `NoChange`. A message box that the
dialog raises over itself counts as performed, and a later `answerMessageBox` answers it.
WHY WM_CLOSE. Do not look for a title-bar button: the options and build point dialogs set
`ControlBox = false` and have none. Do not press keys or use the pointer. A modal WinForms dialog
treats WM_CLOSE as Cancel, so nothing is saved. Declare the constant in NativeMethods.cs and use the
existing `SendMessage`.
CAPTURE TOOL WIRING. Add `CloseDialog()` to IAppSession.cs. In AppSession.cs it uses `LeftActing()`,
so a hover or shown menu is left first, and passes `LiveWindow()`. Add it to TimedAppSession.cs,
TimingRecorder.cs (operation order), SideExecutor.cs (the switch) and AppUiDriver.cs (construction).
In parity/tests/Parity.Tests/Fakes/ScriptedUiDriver.cs add only the missing member. The kept
`invokeMenu` call that opened the dialog returns once it is closed; the existing `CheckKeptCalls`
waits for that and must not be bypassed.
PLAN ACTION, in workflow/src/discovery. Add `closeDialog` to `planActionTypes` and a description
constant in job-schemas.ts, joined into the `describe` text as for the other actions. It should say:
it takes no field; it closes the dialog the scenario is in without a button; use it to leave a
dialog whose buttons are unsafe or missing, or to go on in the form; it proves nothing itself, so
capture the dialog first; it does not answer a message box and never closes the case's form. Add its
literal to scenario-action.ts. Leave the versioned prompt texts in prompts.ts alone.
PLAN VALIDATOR, in plan-validator.ts. Add the `planActions` entry with no fields. Its rule: with
only the case's form on the stack it gives a reason, not `forbidden`, because the form may be only
one of the possible states. Otherwise it leads to the states a closing click leads to: the window
below, with the message box that the opener's code may show, or one of the forms the opener may open
next. Move that part of `acting` into a helper both use, with unchanged results for the existing
actions.
UNSAFE CLOSING. The vocabulary lists no binding of a form's own events, so a plan could not see that
closing runs unsafe code. Add an optional field to the vocabulary class, for example `closeUnsafe`,
with the reason when a `FormClosing` or `FormClosed` handler of the class has an effect or, by
`writes`, writes something. The rule of `closeDialog` is then `forbidden` with that reason. Leave
the field out when there is none, so older vocabularies stay valid.
TARGETS, in targets.ts. For every target of a class that the manifest calls reachable and whose
entries are all menu items that only a path invokes, add to `proof` how the window opens: an
invokeMenu with the route's control and path from `menuPathProofs(...).invocable`. When the item's
class is one of the case forms, also name the form it works on. Add that closeDialog leaves the
window, and the existing sentence that invokeMenu does open the main menu. Append to a proof text
that exists. Targets of all other classes stay byte for byte as they are.
TEXT RULES. workflow/src may not hold the word 'character', the app's name, its forms or its game
terms (app-names.test.ts). Test samples use made-up names and no line of the app's code. Avoid the
texts the line rules refuse, also in comments: in particular no absolute path, and in Parity.Tests
no `MessageBox`, `Application.`, `NativeMethods`, `Show(` or `new Form`.
EXISTING TESTS. Change one only where it lists the actions or a fake lacks the new member. Before
finishing, look for tests that compare a whole built inventory or a whole list of action types, and
prefer adding to a list over rewriting a test.
```

Its reason:

```text
This is the largest group out of reach that one reviewable change can bring. The other groups are
smaller: 119 context menu controls that cannot be told, 46 bindings that start a process, 36
`Opening`, 20 `MouseDown` on recent files, 11 `DragOver`. Everything here was found by reading;
nothing was run.

WHY THE EARLIER ATTEMPT FAILED, AND WHAT IS DIFFERENT
"Open dialogs from the menu bar and close them without a button" gave up because it edited
workflow/tests/app-inventory.test.ts. That test reads the app's own source, but the check runs every
changed test against the sample project, which has no app source. This plan needs no edit there.
`analyzeReach` and `checkScope` stay exactly as they are, and that test asserts only what
`checkScope` returns. The new analysis is a second step that only `buildCoverageManifest` calls.

WHY A NEW CAPTURE ACTION IS PART OF IT
- develop-ability.ts refuses a trial that also passes with the unchanged capture tool. A change to
the reach analysis alone would use only `invokeMenu`, which exists, so it could never be proved.
- `closeDialog` is needed anyway: it is the only way out of the options dialog that does not write
the registry.

WHAT STAYS OUT, ON PURPOSE
- Refused as unsafe: frmOptions.cmdOK, cmdPDFTest, cmdPDFLocation, cmdPDFAppPath and cmdVerifyData;
the OK of both create dialogs; frmSelectPACKSKit.cmdDelete; frmAbout.cmdDonate. The messages that
only these show stay out too. Files they write land in the staged app folder, which all cases of a
run share.
- frmUpdate: its opener has no recorded effect, but its Load reaches the network. The gate on a
form's own events keeps it closed.
- frmMetatype and frmSelectSetting: the scope's reason for frmMetatype says more than that no case
opens it, and "New Window" would also create a new character. A person can decide that in
scope.json.
- frmExport, frmPrintMultiple and frmViewer: their openers have effects or sit in the File menu,
whose texts the code writes.

LEFT OFF THE ITEMS BECAUSE THE SOURCE DOES NOT SHOW THAT A CASE GETS THERE
- frmDiceHits becomes reachable, but shows only for a character that meets the Cyberzombie
requirements.
- The Bioware suite menu items show only with a house rule switched on.
- frmOptions.cboSetting needs a second settings file.
- frmSelectBP.cboBuildMethod is disabled when the menu opens the dialog.
- frmSelectPACKSKit.cmdDelete is hidden except for custom kits.
- "Language file is OK." depends on the language file having no gaps.

LIMITS A REVIEWER SHOULD KNOW
- The write facts follow only calls whose method name one class defines. Following every call by
name would mark nearly every binding as a writer. For the dialogs opened here I compared this with a
search of the app's source for registry and file writes. The only call the rule misses there is the
settings save in frmOptions.cmdOK, which its registry write refuses anyway.
- The "restore defaults" message is the only one its two buttons show. Discovery does not aim at
such a message, although a case that shows it counts it.
- The reasons in scope.json will still say "no case opens it" for these dialogs. A person may reword
them later; nothing depends on it.
```

What its tests show:

```text
No test here has been run yet; this is what the new ones have to show.

workflow/tests/menu-dialogs.test.ts, with made-up forms and no desktop, network or model:
- A deferred dialog that only an item of a menu strip's drop-down opens, with a reason saying that
no case opens it, is `reachable` in the manifest with that item as its entry. The item's Click is no
longer deferred. `checkScope` on the same input still does not hold the dialog and does not throw.
- It stays deferred, and its opener keeps `unsafe: opens ...`, in each of these cases: its reason
says something else; its Load has an effect; its Load writes; the opener has an effect or a write;
the opener also opens a dialog that stays closed; the menu item's text is written by code; the
inventory has no `writes` field, as an older one.
- From small made-up C# sources, `buildSourceInventory` records a registry write and a file write
also through a method of the class and through a method only one class defines. It does not record
reading the registry, a call by a name several classes define, comments or strings. `effects` of the
same bindings are unchanged.
- In a dialog opened this way, the button that writes the registry is `unsafe: writes the registry`
and a plan that clicks it is refused. A binding with the same write in a class that was active
before is not made unsafe.
- A recorded run whose capture shows the dialog observes its controls and its Load. The invokeMenu
between two captures proves the item's Click. When the comparison does not match, nothing counts.
closeDialog alone proves nothing, and a tab proof does not span it.
- The targets of the dialog name the menu path; targets of other classes are the same as without the
change. The vocabulary holds the dialog, its tab texts and the opener without an unsafe reason.
- Plans: invokeMenu, selectTab, capture, closeDialog, then an action of the form is valid.
closeDialog in the case's form, with a field, or on a dialog whose closing handler is unsafe is
refused with its reason.
- The case file schema, the plan actions and `ScenarioActionSchema` agree on closeDialog, and a
vocabulary without the new field still parses.

parity/tests/Parity.Tests/CloseDialogTests.cs, with a fake of the window interface and no window:
- The action expands without fields and is refused with any field; `Describe()` gives `closeDialog`.
- The dialog closes: performed, and one close message was sent to it.
- The active window is the main window or a message box: `WrongType`, and nothing was sent.
- The dialog stays active: `NoChange`. A message box becomes active over it: performed.
- `SideExecutor` calls the session once, and a failure stops the side.

parity/tests/Parity.Hosted.Tests/CloseDialogWindowTests.cs, with windows of its own and all of them
closed at the end:
- A modal form without a control box and without a cancel button closes with the result Cancel, and
its owner is active again.
- A form that cancels its closing makes the action fail.
- A form that asks a question while closing leaves the question as the active window.
```
