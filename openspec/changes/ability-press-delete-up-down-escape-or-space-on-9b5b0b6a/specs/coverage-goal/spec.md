## ADDED Requirements

### Requirement: What a press of a key proves is within reach
The coverage SHALL count the `KeyDown`, `BeforeCheck` and `AfterCheck` of a tree view and the `KeyDown` and `KeyUp` of a text box as actions a case can do, and SHALL count one as covered only as every action: when a case did it and the next capture of that case counts. A deferred binding, and every binding no key proves, as a list box's key or a tree view's `KeyUp`, SHALL stay out of reach for the reason it had.

#### Scenario: A key not yet in a case
- **WHEN** no case presses a key on a tree view whose `KeyDown` is bound
- **THEN** the action is uncovered and is not listed as out of reach

#### Scenario: A key on a list
- **WHEN** a handler is bound to the `KeyDown` of a list box
- **THEN** it is uncovered, and `coverage.json` names it in `outOfReach`

## MODIFIED Requirements

### Requirement: What a press of the mouse proves is within reach
The coverage SHALL count the `DoubleClick` of a tree view, list box or list view, the `MouseDown` of a tree view and the `Click` of a picture box that opens a class as actions a case can do, and SHALL count one as covered only as every action: when a case did it and the next capture of that case counts. A deferred binding, and every binding neither a press of the mouse nor another case action proves, as a label's or a link's click, a tool strip item's double click or a column click, SHALL stay out of reach for the reason it had.

#### Scenario: A double click not yet in a case
- **WHEN** no case double-clicks a list whose `DoubleClick` is bound
- **THEN** the action is uncovered and is not listed as out of reach

#### Scenario: A label's click
- **WHEN** a handler is bound to the `Click` of a label
- **THEN** it is uncovered, and `coverage.json` names it in `outOfReach`
