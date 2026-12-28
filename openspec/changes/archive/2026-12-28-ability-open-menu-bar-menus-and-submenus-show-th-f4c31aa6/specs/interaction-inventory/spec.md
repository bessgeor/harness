## ADDED Requirements

### Requirement: The inventory records what a path of menu item texts needs
The inventory SHALL record of a tool strip item whether it has a drop-down, its `MergeAction`, whether its class's code assigns the item to a variable, and the English language string of its translation tag where that differs from its designer's text. An inventory without these fields SHALL stay readable, identify no menu path and give the same manifest, targets and vocabulary as before.

A path SHALL name an item by its designer's text or its tag's, and SHALL tell it only when no other item of its menu has either. A menu with an item whose text the code can write SHALL tell no item. A menu strip of the main window SHALL show also the items of the strips of the case's form, as WinForms merges them: an item with the `MergeAction` `MatchOnly` adds its drop-down to the main window's item with the same text and never shows itself, and every other item is one of its own. A path on a control with a context menu SHALL start in the control's context menus. A path that fits several items, or that needs the form's strips when not exactly one form can be told, SHALL tell nothing. Opening menus SHALL NOT make a deferred class reachable and SHALL NOT change which bindings are unsafe.

#### Scenario: A form's menu in the main window's strip
- **WHEN** a form's hidden strip has a `MatchOnly` item `File` with `Save` and an item `Special`, and the main window's strip has `File`
- **THEN** a path on the main window's strip reaches `Save` under `File` and reaches `Special`

#### Scenario: A menu with recent files
- **WHEN** code assigns an item of a drop-down to a variable
- **THEN** no path tells an item of that drop-down

### Requirement: An opened path counts for the items the capture shows
A performed `openMenu` SHALL prove only when the latest performed capture before it matched the control in exactly one class, its path tells the items (for a menu strip, with exactly one other class with a menu strip among the matched ones), and the first performed capture after it, with only `wait` and `waitFor` between, holds as its last menu one that shows an item of the last item's drop-down. Then that item, and each item of its drop-down that can be told and that exactly one shown item names, SHALL be `observed` in that capture, and the `DropDownOpening` of each item of the path and, for a context menu, its `Opening` SHALL be `exercised`. No `Click` SHALL be. An item the capture does not show SHALL NOT be observed. Such a capture SHALL observe nothing else.

#### Scenario: A drop-down is shown
- **WHEN** `openMenu` with `Special` stands between two captures and the second shows its drop-down
- **THEN** the item `Special` and the shown items are `observed` and its `DropDownOpening` is `exercised`

#### Scenario: No menu in the capture
- **WHEN** the capture after an `openMenu` shows no menu
- **THEN** nothing is observed or exercised from it

## MODIFIED Requirements

### Requirement: The coverage manifest is built only from proven results
The coverage manifest SHALL list every planned case and capture with the candidate side's outcome in the run's coverage (`observed` for a performed capture, else `failed`, `filtered`, `missing`, `not-run`, `optional-absent` or `skipped-optional`), or `not-captured` when no run read holds the case; every control of an active or reachable class as `observed`, with the case and capture of every recorded tree in which a node matched it or that shows it in a context menu or an opened menu (see the requirements on shown context menus and on opened paths), `windowless` when no tree observed it, its declared type is never a window of its own (a component, a tool strip item, a pop-up menu, a dialog or a grid column) and it is neither a context menu nor a menu item that a shown menu or an opened path can tell, or `unobserved`; the totals of controls to observe SHALL leave the windowless ones out; every binding of an active or reachable class as `exercised`, with its proofs, `unexercised` or `deferred`; and, per case and capture, the automation IDs that matched no control. A node's control name SHALL be its automation ID when the node is a WinForms window and the ID is not a number, and none otherwise. A node SHALL count only when it is shown: its parent is shown and its bounds overlap those of every WinForms window above it; an element that is not a window and has no rectangle SHALL be shown with its parent. A shown node SHALL match a control when its control name names a control declared in the class whose context it is in; the root and the instances of inventoried classes, recognized by the instance name their designer sets or by a declared control of that class's type, SHALL set the context of their subtree. A tab control SHALL show the page named by its one shown `TabItem` child that has children and a name, and that item SHALL match the tab control's tab page whose designer text is that name when exactly one has it. A binding SHALL be `exercised` only by one of five proofs. A tab proof: a tab control showed a page in two consecutive performed captures of a case, a different one in each, with a performed `selectTab` action and no `setValue`, `click`, `selectItem`, `contextMenu`, `openMenu`, `invokeMenu`, `answerMessageBox` or `saveReload` action between them; then its `SelectedIndexChanged`, `Selected`, `Selecting`, `Deselecting` and `Deselected` bindings are exercised in that case. An action proof: the candidate side performed a `setValue`, `click` or `selectItem` action on a control, the latest performed capture before it had only `wait` and `waitFor` actions after it up to the action, and that capture's tree matched the control in exactly one class `K`; then the bindings of `K.<control>` to `TextChanged` and `ValueChanged` (for `setValue`), `Click`, and `CheckedChanged` when the control is a check box or radio button (for `click`), or `SelectedIndexChanged`, `SelectedValueChanged` and `AfterSelect` (for `selectItem`) are exercised, with a proof naming the case, the capture and the action with its index. A menu item proof: the candidate side performed a `contextMenu` action with an item on a control that the latest performed capture before it matched in exactly one class `K`, as for an action proof; then, when exactly one item of that control's context menus in `K` has the invoked text, the `Click` binding of that item and the `Opening` binding of its menu are exercised; when more than one has it, no binding is, since the action does not record which menu opened; and no binding of the control itself is. A menu path proof: the candidate side performed an `invokeMenu` on a control matched as for an action proof, and its path tells one item; then the `Click` of that item, the `DropDownOpening` of each item on the way and, for a context menu, its `Opening` are exercised. A shown menu proof: see the requirement on shown context menus, which exercises only the menu's `Opening`, and the requirement on opened paths. An `answerMessageBox` or `saveReload` action SHALL prove no binding. A control's presence in the source SHALL NOT make it observed, and its presence on screen SHALL NOT make its bindings exercised. A performed candidate capture without its tree, a tree for a capture that was not performed or that belongs to another run, a run whose summary records no trees, a case found in two runs or in no plan, a planned capture a run does not plan, or a document that does not match its schema, including one the inventory itself would write, SHALL be a setup error and SHALL NOT be written.

#### Scenario: Control on screen
- **WHEN** the tree of `build-Diego/skills` holds a visible node with automation ID `cmdAddKnowledgeSkill` under the `frmCreate` node, and `frmCreate` declares that control
- **THEN** the control is `observed` with `build-Diego/skills` listed

#### Scenario: Tab change proves the selection event
- **WHEN** `street-gear-lifestyle` shows page `Lifestyle` and `street-gear-armor` shows `Armor` of tab control `tabStreetGearTabs`, with `selectTab:Armor` performed between them
- **THEN** `frmCreate.tabStreetGearTabs.SelectedIndexChanged` is `exercised` in that case

#### Scenario: Value edit proves the change event
- **WHEN** capture `character-info` matched `frmCreate.txtCharacterName` and the next action, `setValue:txtCharacterName`, was performed
- **THEN** `frmCreate.txtCharacterName.TextChanged` is `exercised` with a proof naming the case, `character-info` and the action

#### Scenario: Restart between captures
- **WHEN** a `saveReload` and a `selectTab` lie between a capture showing page `Gear` and one showing `Common`
- **THEN** the tab control's selection bindings get no proof from them

#### Scenario: Action without a capture before it
- **WHEN** a `click` on `cmdOK` follows a `selectItem` with no capture between them
- **THEN** the `click` proves nothing

#### Scenario: Control scrolled out of its panel
- **WHEN** a node with automation ID `lblSkillName` lies below the bounds of the panel window above it
- **THEN** it is neither matched nor unresolved

#### Scenario: Visible button is not exercised
- **WHEN** a button is observed in every capture and no action clicked it
- **THEN** its `Click` binding is `unexercised`

#### Scenario: Missing tree
- **WHEN** a run's candidate side performed capture `skills` and the run has no tree for it
- **THEN** the inventory fails with a setup error naming the run, case and capture

#### Scenario: Failed capture
- **WHEN** the candidate side's `skills` capture failed
- **THEN** that tuple is `failed` and no control is observed from it

#### Scenario: A context menu on a button with its own click
- **WHEN** a capture matched `frmCareer.cmdDeleteGear` and the next action, `contextMenu` on `cmdDeleteGear` with an item of `cmsDeleteGear`, was performed
- **THEN** `cmsDeleteGear`'s `Opening` and that item's `Click` are `exercised`, and `frmCareer.cmdDeleteGear.Click` is not

#### Scenario: An item text two menus of a tree have
- **WHEN** the menus `cmsArmor` and `cmsArmorGear` of `treArmor` each have an item `Notes` and `contextMenu` on `treArmor` with `Notes` was performed
- **THEN** neither item's `Click` and neither menu's `Opening` is `exercised`

#### Scenario: A check box toggle
- **WHEN** a capture matched check box `chkJoinGroup` and the next action, `click` on it, was performed
- **THEN** its `Click` and `CheckedChanged` bindings are `exercised`

### Requirement: A shown context menu counts for the menu it can be told to be
The inventory SHALL record the name a context menu's window answers with, which is its automation ID: the `Name` its designer gives it, which may differ from its field name, or an empty one when its designer creates it in a container, whose site has no name; an inventory without it SHALL stay readable and identify no menu. A performed `contextMenu` action without item SHALL prove only when the latest performed capture before it matched the control in exactly one class, the first performed capture after it, with only `wait` and `waitFor` between, holds a shown menu in its tree, and that menu can be told among the control's menus: for a window with a name, the one menu with that name, or, among several with it, the one that alone holds every shown item; for a window without one, the one menu without a name whose items are exactly the shown ones, where for a tree view no other menu of the class without a name may have the same items. Then the menu, and each of its items whose text no other item of the menu has and exactly one shown item has, SHALL be `observed` in that capture, and the menu's `Opening` SHALL be `exercised`; no item's `Click` and no binding of the control SHALL be. A shown menu is a `ControlType.Menu` node under the root of the tree, whatever the class of its window. A capture with a shown menu SHALL observe nothing else and SHALL compare nothing another action or tab selection did. A menu that cannot be told, one in a window that is not a WinForms one included, SHALL prove nothing. The coverage SHALL count such a menu or item only when that capture matched, and SHALL name a menu or item that neither a shown menu nor an opened path can tell as out of reach for that reason.

#### Scenario: A menu with a shared window name
- **WHEN** `treArmor` opens menus that share the name `cmsWeapon` and the shown items are all held by one of them only
- **THEN** that menu and its items are `observed` and its `Opening` is `exercised`

#### Scenario: Two menus fit
- **WHEN** two menus of the control have the window's name and both hold every shown item
- **THEN** nothing is observed or exercised from the capture

#### Scenario: A menu of Windows over a capture
- **WHEN** a `click` is followed by a `contextMenu` without item that opens a text box's own menu, and then by a capture
- **THEN** nothing is observed from that capture and the `click` gets no proof from it

#### Scenario: A menu window without a name
- **WHEN** the tree's menu node has an empty automation ID and its items are all and only those of one menu `treArmor` can open
- **THEN** that menu and its items are `observed` and its `Opening` is `exercised`

#### Scenario: Menus without a name that hold the same items
- **WHEN** a tree view shows a menu without a name whose only item `Notes` is also the only item of another such menu of the class
- **THEN** nothing is observed or exercised from the capture
