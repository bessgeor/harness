# Design

The plan it was written from:

```text
Case file (contracts/schemas/parity-cases.schema.json and its example): add two action types that
use only existing fields, so stored cases, plans and answers stay readable. `openMenu` takes control
and item. It opens the menus along a path and shows them in the next capture, invoking nothing.
`invokeMenu` takes control and item. It opens the menus along the path and invokes its last part.
`item` is the path: item texts without accelerator ampersands, joined with ' > ', for example
'Special' or 'Special > Cloning Machine'. `control` is a menu strip (`menuStrip`) or a control with
a context menu (`cmdAddVehicle`, path 'Gear > Add Gear'). An `invokeMenu` path on a menu strip needs
at least two parts, so an item right on the strip is only opened. Describe both in the CaseAction
text. Add `openMenu` and `invokeMenu` to the operations of parity-capture-timing.schema.json.
Parity.Cases: add OpenMenuAction and InvokeMenuAction records, whose Describe() gives
`openMenu:<control>=<path>` and `invokeMenu:<control>=<path>`. Map them in ActionExpander and Wire.
Refuse an empty path part and a path or control that holds '=' (the coverage splits the description
at the first one). Leave contextMenu as it is.
Parity.Capture, opening: extend IControlAccess and UiaControlAccess with a way to open a path. For a
menu strip, find the control with ControlFinder in the active window and take its one MenuItem with
the first text. For any other control, open its context menu as today and take the first part from
that menu. Open each further part from the menu opened last. Open an item through its
ExpandCollapsePattern, or its InvokePattern where it has none (in WinForms the default action of an
item with a drop-down shows the drop-down), through DialogSafeCaller. Then wait, as WaitForMenu
does, for a new visible top-level window of the process that holds menu items. Use neither the
pointer nor Alt.
Parity.Capture, failures: fail with the existing kinds when the text is missing or stands twice in a
level (name the items there), when the item is disabled or off screen, when no new menu window
opens, when openMenu's last part has no drop-down, and when invokeMenu's last part has one. A
disabled item must fail, because invoking it does nothing. On every failure close whatever was
opened.
Parity.Capture, closing: press Escape once per open menu, the innermost first, and wait until each
window is gone. After a menu strip, press it once more only while an item of the strip still has the
keyboard focus. Never send an Escape that could reach a dialog and cancel it. Fail when a menu stays
on screen. After it, neither a menu nor a selected item of the strip may be left, so the next
capture differs from the one before only by the shown menus.
Parity.Capture, showing: let ShownMenu, SessionMenu and TooltipPicture hold several menus. openMenu
pictures every open menu (the context menu and its submenu, or the drop-down of the strip), and the
next capture draws all of them where they stood, also when one reaches past the window. Describe
appends one ControlType.Menu node under the root for each, outermost first, each with its own items.
A menu shown by contextMenu keeps exactly the tree and picture it has now. Add OpenMenu and
InvokeMenu to IAppSession, AppSession (LeftActing, and Hold with the active window as for
contextMenu), TimedAppSession, TimingRecorder and SideExecutor.Perform. Extend the fakes.
Inventory (designer-parser.ts, source-inventory-document.ts, source-inventory.ts): record as
optional fields, absent in older inventories, (a) that a ToolStripMenuItem has a drop-down (its
DropDownItems list), (b) its MergeAction, and (c) that the class's code hands the item to a variable
(`<variable> = mnuMRU0;`), so its text can be anything at run time. Without (a) nothing new is told,
so stored inventories and manifests mean the same. The app replaces the texts of these items by
their Tag when a menu opens: record the English string of the Tag where it differs from the designer
text, from language-strings.ts, and accept either text; an item counts only when no other item of
its level has either.
Which menus a strip has (reach.ts): the strip of the main window also shows the menus of the
character form in it, whose own strip the designer hides. A top-level item of the form's MenuStrip
with MergeAction MatchOnly adds its items to the strip's item of the same text and never shows
itself; any other is an item of its own. Write one function that resolves a control and a path to
the item, its class and the menus opened on the way, given the strip's class and the character
form's class. It returns null when a text fits several items or the control's context menus leave
more than one candidate. Everything else (manifest, coverage, targets, vocabulary, validator) uses
this function.
The File menu stays untold: a drop-down with an item whose text the code writes (point c above) is
neither told, nor counted, nor offered, since it lists the machine's recently used files. Its items
keep the reason they have now.
Reach: isProvable accepts the DropDownOpening of a told drop-down and the Click of a told item.
analyzeReach must not let these bindings make a deferred class reachable: leave them out of
`opening`, so a Click that opens a class which stayed deferred is still `unsafe: opens …`, one with
an effect is still unsafe, and checkScope accepts and refuses exactly what it does now. Add a test
that the reachable classes and the unsafe bindings are the same with and without the new fields.
Manifest (coverage-manifest.ts, tree-matching.ts): add both types to the acting types. For a
performed openMenu, take the capture right before and right after it as menuProofs does. The one
before must match the control in exactly one class and, for a strip, controls of exactly one class
with a MenuStrip of its own beside the strip's class. The last Menu node of the capture after it
must show at least one known item. Then the opened item and each shown item that can be told are
seen in that capture, and the DropDownOpening of the items on the path (and the Opening of the
context menu) is proved. For a performed invokeMenu, add the Click of the last item and the openings
on the path to the action proofs, with message boxes as for the other acting actions. A capture with
a menu over it still proves nothing else, and items that are hidden are not seen.
Coverage (screen-coverage.ts): told items are `unobserved` instead of `windowless`, so they leave
outOfReach when a case can show them and count only with a matching capture. Correct the wording of
`noWindow` where it now says too much. Nothing else may change its reason.
Discovery vocabulary (plan-vocabulary.ts): give a class a plan can start in an optional `menuBar`
with the strip's control name and its told drop-downs, each with its items, texts and bindings,
those of the main window's class included with their unsafe reasons. Give the items of context menus
their submenus in the same way. All new fields are optional, so sealed vocabularies stay readable.
Discovery plans (job-schemas.ts, plan-validator.ts, registry-document.ts): add both types to
planActionTypes, planActions, the registry's actions, controlActions and the answer schema's
description. openMenu keeps the plan in its window and is refused for an untold drop-down.
invokeMenu follows the bindings of its item as contextMenu with an item does: forbidden when any
raised binding is unsafe, else it may open a form or leave a message box for answerMessageBox. Only
the window that shows the strip, the case's form and not a dialog, takes a menu strip as control.
Discovery targets (targets.ts): one controls target per told drop-down, `<Class>/-#menu-<item>` or
with its common pages, with a `proof` text that gives the exact openMenu action. Handler targets
whose bindings need a path get a `proof` text, too, with the exact invokeMenu action. rank-v7 and
scenario-v6 are pinned by tests and stored tunings, and say that a scenario cannot open the main
menu. Do not change that text or the versions: say in the proof texts and in the answer schema's
description that openMenu and invokeMenu do open it, whatever the instructions say.
Specs: change the requirements of interaction-discovery (its scenario `A main menu item`),
interaction-inventory, visual-parity-capture, parity-contracts and coverage-goal that this touches.
Say that the File menu, unsafe items and items right on the strip stay out, and that the highlighted
strip item of an open menu is not pictured, as the menu is closed before the window is captured.
```

Its reason:

```text
This brings 84 items: 45 controls, 31 actions and 8 messages. It is one action family for the
capture tool, and the unchanged tool cannot pass its trial.

Alternatives weighed:
- Context menus that cannot be told apart (119 controls, 36 Openings, many Clicks) are the larger
group. Telling them apart needs either a sound static flow from more than a hundred node assignments
to trees, or the notes of the instrumented original. The trial's coverage reads only the UI trees of
a run, and such a change may need nothing new from the capture tool, so the unchanged tool could
pass the same trial. It would be a poor next step in this form.
- Keys (36 KeyDown, 10 KeyUp) and double-clicks (26) bring fewer items.
- The dialogs behind the menu bar (options, about, metatype, build method, print, history) need a
person to change their reasons in parity/inventory/scope.json, because checkScope refuses a
reachable class whose reason says that no case opens it. This ability must therefore not make them
reachable. It only shows the menu items that lead to them.

Left out of `items` on purpose:
- Everything in the File menu. It lists recently used files, which may differ between the two apps
and belong to the machine's user.
- frmCareer.mnuCreateEdit and mnuEditCopy, which the designer hides.
- Items shown only for sprites, mutant critters or possessing critters, or with the bioware suite
option, since I did not see that a fixture has these.
- frmMain.mnuToolsDiceRoller.Click, which opens a window that is not modal.

Not verified: I found no recorded UI tree in the folders I could read. How UI Automation reports the
items of the merged menu bar in the real app is taken from the designers and from WinForms'
behaviour; the hosted test and the trial have to confirm it. The English language file was not
readable either, so whether each shown text equals its designer text is open (see the step on
texts).
```

What its tests show:

```text
workflow/tests/menu-paths.test.ts, on small designer texts and recorded-like trees:
- The parser records drop-downs, merge actions and items the code writes; an inventory without these
fields gives the same manifest, targets and vocabulary as before.
- A path resolves through a merged strip (Insert as its own menu, MatchOnly into the menu of the
same text) and through a context menu's submenu. It resolves to nothing for a text that stands
twice, for two possible forms and for a menu with items the code writes.
- An openMenu between two captures shows the opened item and the shown items and proves
DropDownOpening. It proves nothing when the capture before or after is missing, when the action
failed, when no menu is in the tree or when the capture did not match; a hidden item stays
unobserved.
- An invokeMenu proves the Click, the openings on its path and the message its next capture shows.
- Clicks that open a deferred class, start a process or save stay unsafe, and the set of reachable
classes is the same as without the ability.
- The validator accepts a plan with both actions, refuses the File menu, unsafe items, unknown
texts, a wrong field and a strip used from a dialog; targets carry the exact action in `proof`; the
registry's actions and the schema's actions agree (vocabularyGaps is empty).

parity/tests/Parity.Tests/MenuPathTests.cs, with fakes and no window: the expander's fields and
refusals; the order of opening, picturing and closing; one Menu node per open menu, outermost first;
every failure closes what was opened; a disabled item, an item without a drop-down for openMenu and
one with a drop-down for invokeMenu fail; a later action forgets the menus; contextMenu's tree is
unchanged.

parity/tests/Parity.Hosted.Tests/MenuBarTests.cs, with windows of its own: a main form with a menu
strip and an MDI child whose hidden strip is merged into it. openMenu shows the child's drop-down,
raises DropDownOpening, invokes nothing and leaves no menu, selected item or changed focus, so a
capture after the next action equals the one before. invokeMenu raises exactly one Click, also when
it opens a modal dialog. A submenu of a context menu is pictured together with its parent. In a
dialog with a cancel button, closing a submenu does not close the dialog.
```
