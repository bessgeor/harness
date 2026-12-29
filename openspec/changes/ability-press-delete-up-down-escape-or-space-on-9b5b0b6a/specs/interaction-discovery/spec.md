## ADDED Requirements

### Requirement: A plan presses a key only where it proves a binding
A scenario plan's `pressKey` SHALL name a control of the window it acts in and, as item, one of `Delete`, `Up`, `Down`, `Escape` and `Space`. The plan SHALL be invalid when the key is another, when the control is not of the kind the key takes (a tree view for `Delete` and `Space`, a text box for the others), when the control has no binding the key proves, or when a binding the key can raise on it is unsafe, including, for `Space`, those of the check of a node. An `Escape` whose handler closes a dialog SHALL return the plan to the window below, and one that would close the case's form SHALL make the plan invalid.

#### Scenario: A key without a binding
- **WHEN** a plan presses `Escape` on a search box whose `KeyDown` closes nothing
- **THEN** the plan is invalid and no desktop lane runs it

#### Scenario: A dialog closed with Escape
- **WHEN** a plan presses `Escape` on the edit box of a dialog whose handler closes it, and then acts on the window below
- **THEN** the plan is valid

## MODIFIED Requirements

### Requirement: Targets come from the baseline's gaps
Discovery SHALL write `targets.json` with one target per group of `unobserved` controls of an active or reachable class that share the chain of tab pages containing them (ID `<Class>/<page>/…` by page control names, or `<Class>/-` for controls on no tab page), except that the unobserved context menu and menu items that a shown menu can tell are one target per menu (ID `<Class>/<page>/…#menu-<menu>`, with the pages common to the controls on which the menu can be told, and a text that says a `contextMenu` without item on one of those controls followed by a capture proves it), that the other unobserved menu items an opened path can show are one target per drop-down (ID `<Class>/<page>/…#menu-<item>`, with the item whose drop-down holds them, and a proof that gives the exact `openMenu` action), one target per tab control of an active or reachable class with an unexercised `SelectedIndexChanged`, `Selected`, `Selecting`, `Deselecting` or `Deselected` binding (ID `<Class>.<tabControl>#selection`), and one target per handler of an active or reachable class with at least one provable binding that is unexercised or has an unproved prompt that counts for it (ID `<Class>#<handler>`, listing the unexercised bindings, those unproved prompts and their controls; see the requirement on coverage per prompt). A binding SHALL be provable when its control is not windowless and its control type takes a case file action that proves its event, when its control is an item of a context menu of a control that takes `contextMenu` and no other item of that control's menus has its text (accelerator ampersands left out), when it is the `Opening` of a menu with such an item or of a menu that a shown menu can tell, when it is the `DropDownOpening` of an item whose drop-down `openMenu` can open or the `Click` of an item `invokeMenu` can invoke, when a press of the mouse proves it: the `DoubleClick` of a tree view, list box or list view, the `MouseDown` of a tree view, or the `Click` of a picture box that opens a class, or when a press of a key proves it: the `KeyDown`, `BeforeCheck` or `AfterCheck` of a tree view, or the `KeyDown` or `KeyUp` of a text box; the target of a binding that only a path raises or only a press of the mouse or of a key proves SHALL give the exact action in its proof. The plan vocabulary SHALL mark as capturable each menu that a shown menu can tell. Controls, bindings and prompts that a registry entry recorded for the same source hash proved SHALL count as covered, and a target left with nothing SHALL be dropped. Unexercised bindings that are not provable SHALL be counted as out of reach by event and by control type and SHALL NOT become targets. A thread without targets SHALL conclude without model jobs.

#### Scenario: Controls on one page
- **WHEN** the baseline leaves `lblWeaponAP` and `lblWeaponRC` of `frmCareer`, both inside page `tabWeapons` of page `tabStreetGear`, unobserved
- **THEN** one target `frmCareer/tabStreetGear/tabWeapons` lists both controls

#### Scenario: Proved by the registry
- **WHEN** a registry entry for the current source hash proved every control of a target
- **THEN** that target is not in `targets.json`

#### Scenario: A karma spending button
- **WHEN** the baseline leaves the `Click` binding of the button `cmdImproveBOD` in `frmCareer`, handled by `cmdImproveBOD_Click`, unexercised
- **THEN** the target `frmCareer#cmdImproveBOD_Click` lists that binding and the control `cmdImproveBOD`

#### Scenario: A label's click
- **WHEN** a `Click` binding of a `Label` is unexercised
- **THEN** it is counted out of reach under `Click` and `Label` and is in no target

#### Scenario: A main menu item
- **WHEN** a `Click` binding of a `ToolStripMenuItem` in a drop-down of the main menu that a path can tell is unexercised
- **THEN** its handler's target lists it and gives the `invokeMenu` action that proves it

#### Scenario: A context menu no capture has shown
- **WHEN** the baseline leaves a context menu and its items unobserved and a shown menu can tell the menu
- **THEN** one target `<Class>/<pages>#menu-<menu>` lists them and says how a capture proves them

#### Scenario: A double click on a list
- **WHEN** the `DoubleClick` binding of a list box is unexercised
- **THEN** its handler's target lists it and gives the `doubleClick` action that proves it

#### Scenario: A key on a tree
- **WHEN** the `KeyDown` binding of a tree view is unexercised
- **THEN** its handler's target lists it and gives the `pressKey` action with `Delete` that proves it
