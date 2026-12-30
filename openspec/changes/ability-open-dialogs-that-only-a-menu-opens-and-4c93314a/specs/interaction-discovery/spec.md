## ADDED Requirements

### Requirement: A plan closes a dialog without a button
A plan SHALL be able to use `closeDialog`, with no field, to leave a dialog it is in. The plan SHALL go on in the window below, or in a dialog that the opener may open next. A `closeDialog` that can only be in the case's form SHALL make the plan `invalid-plan`. The vocabulary SHALL name, for a class whose `Closing`, `Closed`, `FormClosing` or `FormClosed` handler has an effect or writes, that binding and why; a plan that closes such a window SHALL be `invalid-plan` naming it. A vocabulary without this field SHALL stay readable.

#### Scenario: A dialog left in the middle of a plan
- **WHEN** a plan invokes the menu item that opens a dialog, captures it, closes it and then acts in the form
- **THEN** the plan is valid

#### Scenario: Closing runs a write
- **WHEN** a dialog's `FormClosing` handler writes a file and a plan closes it
- **THEN** the plan is `invalid-plan` naming that binding

### Requirement: Targets of a dialog that only a menu item opens say how to open it
Every target of a reachable class whose entries are all menu items that only a path invokes SHALL say in its proof text the `invokeMenu` control and path of each such item, the form of the case where the item is that form's, and that `closeDialog` leaves the dialog. Targets of other classes SHALL be as they would be without this.

#### Scenario: A dialog of the Tools menu
- **WHEN** a dialog is reachable only through a Tools menu item
- **THEN** each of its targets names the path to that item and `closeDialog`
