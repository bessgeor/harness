## ADDED Requirements

### Requirement: Plans open menus by their path
`openMenu` and `invokeMenu` SHALL be plan actions with a `control` and an `item`, in the answer schema, the validator and the registry. The plan vocabulary SHALL list, for a class a case's form can be, the main window's menu strip with the drop-downs a path can tell, merged with the form's own, their texts and bindings, unsafe ones with their reasons, and for each context menu item its submenu. A plan SHALL be valid with such an action only when the path tells one item from a control of the window: the menu strip only in the window of the case's form, the last item of an `openMenu` one with a drop-down and that of an `invokeMenu` one without, and not right on a strip. An action that raises an unsafe binding SHALL be invalid. An `openMenu` SHALL leave the plan in its window, and an `invokeMenu` SHALL follow its bindings as a `contextMenu` with an item does. The answer schema's description SHALL say that these actions open the main menu and its submenus.

#### Scenario: The File menu
- **WHEN** a plan opens the path `File` whose drop-down holds recent files
- **THEN** the plan is `invalid-plan`

#### Scenario: An unsafe item
- **WHEN** a plan invokes a menu item whose code reaches the network
- **THEN** the plan is `invalid-plan` naming the unsafe binding

#### Scenario: A menu strip from a dialog
- **WHEN** a plan opens a dialog and then names the main menu strip
- **THEN** the plan is `invalid-plan`

## MODIFIED Requirements

### Requirement: Targets come from the baseline's gaps
Discovery SHALL write `targets.json` with one target per group of `unobserved` controls of an active or reachable class that share the chain of tab pages containing them (ID `<Class>/<page>/…` by page control names, or `<Class>/-` for controls on no tab page), except that the unobserved context menu and menu items that a shown menu can tell are one target per menu (ID `<Class>/<page>/…#menu-<menu>`, with the pages common to the controls on which the menu can be told, and a text that says a `contextMenu` without item on one of those controls followed by a capture proves it), that the other unobserved menu items an opened path can show are one target per drop-down (ID `<Class>/<page>/…#menu-<item>`, with the item whose drop-down holds them, and a proof that gives the exact `openMenu` action), one target per tab control of an active or reachable class with an unexercised `SelectedIndexChanged`, `Selected`, `Selecting`, `Deselecting` or `Deselected` binding (ID `<Class>.<tabControl>#selection`), and one target per handler of an active or reachable class with at least one provable binding that is unexercised or has an unproved prompt that counts for it (ID `<Class>#<handler>`, listing the unexercised bindings, those unproved prompts and their controls; see the requirement on coverage per prompt). A binding SHALL be provable when its control is not windowless and its control type takes a case file action that proves its event, when its control is an item of a context menu of a control that takes `contextMenu` and no other item of that control's menus has its text (accelerator ampersands left out), when it is the `Opening` of a menu with such an item or of a menu that a shown menu can tell, or when it is the `DropDownOpening` of an item whose drop-down `openMenu` can open or the `Click` of an item `invokeMenu` can invoke; the target of a binding that only a path raises SHALL give the exact action in its proof. The plan vocabulary SHALL mark as capturable each menu that a shown menu can tell. Controls, bindings and prompts that a registry entry recorded for the same source hash proved SHALL count as covered, and a target left with nothing SHALL be dropped. Unexercised bindings that are not provable SHALL be counted as out of reach by event and by control type and SHALL NOT become targets. A thread without targets SHALL conclude without model jobs.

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
