## ADDED Requirements

### Requirement: The inventory records what a binding writes
The inventory SHALL record, per binding, whether the code its handler reaches writes the registry, writes files, or both, and SHALL list only the bindings that write something. A method writes the registry when it names `Registry` or `RegistryKey` and calls `SetValue`, `DeleteValue`, `DeleteSubKey` or `DeleteSubKeyTree`; reading a value is no write. It writes files when it uses `FileMode.Create`, `CreateNew`, `OpenOrCreate`, `Append` or `Truncate`, a member of `File` that writes, copies, moves or deletes, `Directory.CreateDirectory`, `Delete` or `Move`, or creates a `StreamWriter`. It SHALL follow only calls by a method name that one class defines, and the subscribers of a raised event, so a write reached only through a name that several classes define is not recorded. What a binding writes SHALL NOT be one of its effects. An inventory without this record SHALL stay readable and SHALL mean that what its bindings write is not known, never that they write nothing.

#### Scenario: A write through a method
- **WHEN** a handler calls a method of its class that sets a registry value
- **THEN** the binding is recorded as writing the registry

#### Scenario: Reading only
- **WHEN** a handler only reads a registry value
- **THEN** the binding is not listed

### Requirement: Dialogs that only a menu item opens are reachable when opening them is harmless
The coverage manifest SHALL make a deferred class `reachable` when a menu item that an `invokeMenu` path can invoke opens it and all of the following hold: the class's scope reason says only that no case opens it (`no case opens it` or `open no menu`); none of the class's own form events has an effect or a write; the item's `Click` belongs to an active or reachable class, no event deferral covers it, and it has no effect and no write; and every class that `Click` opens is active, reachable or may be opened by these rules. The class's entries SHALL be the `Click` bindings that open it so. A dialog opened so SHALL NOT make a further deferred class reachable. In a class opened so, a binding that writes SHALL be unsafe with the reason `unsafe: writes the registry`, `unsafe: writes files` or `unsafe: writes the registry, writes files`, unless an effect or a closed class it opens already gives its reason. A binding that was unsafe before and writes SHALL stay unsafe. Other bindings of classes that were active or reachable before SHALL NOT become unsafe because of what they write. An inventory that does not record what its bindings write SHALL make no class reachable this way. The scope's own check SHALL NOT follow menu paths.

#### Scenario: A dialog from a menu
- **WHEN** a deferred class with the reason that no case opens it is opened only by a menu item that is safe to invoke, and its `Load` neither has an effect nor writes
- **THEN** the manifest lists it as `reachable` with that item's `Click` as its entry

#### Scenario: A dialog that reaches the network when it loads
- **WHEN** the `Load` of such a class reaches the network
- **THEN** the class stays `deferred` and the item's `Click` stays unsafe

#### Scenario: A button that saves the settings
- **WHEN** a button of a dialog opened so sets a registry value
- **THEN** its `Click` is `deferred` with `unsafe: writes the registry`

### Requirement: Closing a dialog without a button proves nothing
A `closeDialog` action SHALL prove no control, binding or message, and no tab proof SHALL span it.

#### Scenario: A dialog closed between two captures
- **WHEN** a `selectTab` and a `closeDialog` stand between two captures that show different pages of a tab control
- **THEN** the tab control's selection bindings get no proof from them

## MODIFIED Requirements

### Requirement: The scope declares every class as active or deferred
`parity/inventory/scope.json` SHALL declare every inventoried class exactly once as `active` or `deferred` with a non-empty reason, and SHALL list the events deferred in every class, each with a non-empty reason. A class the scope file does not declare, a declared class the source does not have, an unknown scope value or an empty reason SHALL be a setup error. A deferred class that a provable, safe binding of an active or reachable class opens SHALL be `reachable`, with those bindings as its entries; a class reachable in this way whose reason is only that no case opens it SHALL be a setup error naming the class and an opening binding. A class that only menu items invoked by their path open may be `reachable` as well, as the requirement on such dialogs says, and its reason SHALL stay as it is. Controls and bindings of a deferred class that is not reachable, bindings of a deferred event, and unsafe bindings SHALL be `deferred` with their reason and SHALL NOT count toward the active totals; those of a reachable class SHALL count toward them.

#### Scenario: A new form
- **WHEN** the source gains a form that the scope file does not declare
- **THEN** the inventory fails with a setup error naming the form

#### Scenario: A dialog is deferred
- **WHEN** `frmAbout` is declared `deferred` and no binding that a case can use opens it
- **THEN** each of its controls and bindings is `deferred` with that reason in the manifest

#### Scenario: A reachable dialog deferred as unopened
- **WHEN** `frmExpense` is declared `deferred` with the reason that no case opens it and `frmCareer`'s `cmdKarmaGained_Click` opens it
- **THEN** the inventory fails with a setup error naming `frmExpense` and `frmCareer.cmdKarmaGained.Click`

### Requirement: The inventory records what a path of menu item texts needs
The inventory SHALL record of a tool strip item whether it has a drop-down, its `MergeAction`, whether its class's code assigns the item to a variable, and the English language string of its translation tag where that differs from its designer's text. An inventory without these fields SHALL stay readable, identify no menu path and give the same manifest, targets and vocabulary as before.

A path SHALL name an item by its designer's text or its tag's, and SHALL tell it only when no other item of its menu has either. A menu with an item whose text the code can write SHALL tell no item. A menu strip of the main window SHALL show also the items of the strips of the case's form, as WinForms merges them: an item with the `MergeAction` `MatchOnly` adds its drop-down to the main window's item with the same text and never shows itself, and every other item is one of its own. A path on a control with a context menu SHALL start in the control's context menus. A path that fits several items, or that needs the form's strips when not exactly one form can be told, SHALL tell nothing. Opening menus SHALL NOT make a deferred class reachable and SHALL NOT change which bindings are unsafe; invoking an item can, only as the requirement on dialogs that only a menu item opens says.

#### Scenario: A form's menu in the main window's strip
- **WHEN** a form's hidden strip has a `MatchOnly` item `File` with `Save` and an item `Special`, and the main window's strip has `File`
- **THEN** a path on the main window's strip reaches `Save` under `File` and reaches `Special`

#### Scenario: A menu with recent files
- **WHEN** code assigns an item of a drop-down to a variable
- **THEN** no path tells an item of that drop-down
