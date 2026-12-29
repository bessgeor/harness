## MODIFIED Requirements

### Requirement: The coverage manifest is built only from proven results
The coverage manifest SHALL list every planned case and capture with the candidate side's outcome in the run's coverage (`observed` for a performed capture, else `failed`, `filtered`, `missing`, `not-run`, `optional-absent` or `skipped-optional`), or `not-captured` when no run read holds the case; every control of an active or reachable class as `observed`, with the case and capture of every recorded tree in which a node matched it or that shows it in a context menu or an opened menu (see the requirements on shown context menus and on opened paths), `windowless` when no tree observed it, its declared type is never a window of its own (a component, a tool strip item, a pop-up menu, a dialog or a grid column) and it is neither a context menu nor a menu item that a shown menu or an opened path can tell, or `unobserved`; the totals of controls to observe SHALL leave the windowless ones out; every binding of an active or reachable class as `exercised`, with its proofs, `unexercised` or `deferred`; and, per case and capture, the automation IDs that matched no control. A node's control name SHALL be its automation ID when the node is a WinForms window and the ID is not a number, and none otherwise. A node SHALL count only when it is shown: its parent is shown and its bounds overlap those of every WinForms window above it; an element that is not a window and has no rectangle SHALL be shown with its parent. A shown node SHALL match a control when its control name names a control declared in the class whose context it is in; the root and the instances of inventoried classes, recognized by the instance name their designer sets or by a declared control of that class's type, SHALL set the context of their subtree. A tab control SHALL show the page named by its one shown `TabItem` child that has children and a name, and that item SHALL match the tab control's tab page whose designer text is that name when exactly one has it. A binding SHALL be `exercised` only by one of seven proofs. A tab proof: a tab control showed a page in two consecutive performed captures of a case, a different one in each, with a performed `selectTab` action and no `setValue`, `click`, `selectItem`, `contextMenu`, `openMenu`, `invokeMenu`, `pointerClick`, `doubleClick`, `pressKey`, `answerMessageBox` or `saveReload` action between them; then its `SelectedIndexChanged`, `Selected`, `Selecting`, `Deselecting` and `Deselected` bindings are exercised in that case. An action proof: the candidate side performed a `setValue`, `click` or `selectItem` action on a control, the latest performed capture before it had only `wait` and `waitFor` actions after it up to the action, and that capture's tree matched the control in exactly one class `K`; then the bindings of `K.<control>` to `TextChanged` and `ValueChanged` (for `setValue`), `Click`, and `CheckedChanged` when the control is a check box or radio button (for `click`), or `SelectedIndexChanged`, `SelectedValueChanged` and `AfterSelect` (for `selectItem`) are exercised, with a proof naming the case, the capture and the action with its index. A menu item proof: the candidate side performed a `contextMenu` action with an item on a control that the latest performed capture before it matched in exactly one class `K`, as for an action proof; then, when exactly one item of that control's context menus in `K` has the invoked text, the `Click` binding of that item and the `Opening` binding of its menu are exercised; when more than one has it, no binding is, since the action does not record which menu opened; and no binding of the control itself is. A menu path proof: the candidate side performed an `invokeMenu` on a control matched as for an action proof, and its path tells one item; then the `Click` of that item, the `DropDownOpening` of each item on the way and, for a context menu, its `Opening` are exercised. A shown menu proof: see the requirement on shown context menus, which exercises only the menu's `Opening`, and the requirement on opened paths. A press proof: the candidate side performed a `pointerClick` or `doubleClick` on a control matched as for an action proof; then a `doubleClick` exercises only the `DoubleClick` binding of a tree view, list box or list view, a `pointerClick` with an item only the `MouseDown` binding of a tree view, and a `pointerClick` without item only the `Click` binding of a picture box, and that one only when it opens a class. Only a binding of a declared control that is a window, and not of a part of it, SHALL be proved by a press, and such a binding SHALL NOT thereby make a deferred class reachable or an unsafe binding safe. A key proof: the candidate side performed a `pressKey` on a control matched as for an action proof; then `Delete` exercises only the `KeyDown` of a tree view, `Space` only its `BeforeCheck` and `AfterCheck`, `Escape` only a `KeyDown` of a text box whose handler closes its form, `Up` and `Down` only any other `KeyDown` of a text box, and `Up` also its `KeyUp`. A `KeyUp` or an `AfterCheck` SHALL be proved only when the capture right after the key, with only `wait` and `waitFor` between, matched the control in the same class `K` and shows no message box. Only a binding of a declared control that is a window, and not of a part of it, SHALL be proved by a key, and such a binding SHALL NOT thereby make a deferred class reachable or an unsafe binding safe. An `answerMessageBox` or `saveReload` action SHALL prove no binding. A control's presence in the source SHALL NOT make it observed, and its presence on screen SHALL NOT make its bindings exercised. A performed candidate capture without its tree, a tree for a capture that was not performed or that belongs to another run, a run whose summary records no trees, a case found in two runs or in no plan, a planned capture a run does not plan, or a document that does not match its schema, including one the inventory itself would write, SHALL be a setup error and SHALL NOT be written.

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

#### Scenario: A double click on a node
- **WHEN** a capture matched `frmCareer.treLifestyles` and the next action, `doubleClick` on it with the text of a node, was performed
- **THEN** its `DoubleClick` binding is `exercised`, and no `MouseDown` binding is from that action

#### Scenario: A press on a picture that opens nothing
- **WHEN** `pointerClick` without item was performed on a picture box whose `Click` binding opens no class
- **THEN** that binding stays `unexercised`

#### Scenario: A check that asks a question
- **WHEN** `pressKey` with `Space` was performed on a tree view and the capture right after it shows a message box
- **THEN** its `BeforeCheck` binding is `exercised` with the prompt the box shows, and its `AfterCheck` binding gets no proof from it
