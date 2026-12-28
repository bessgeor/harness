## ADDED Requirements

### Requirement: What a press of the mouse proves is within reach
The coverage SHALL count the `DoubleClick` of a tree view, list box or list view, the `MouseDown` of a tree view and the `Click` of a picture box that opens a class as actions a case can do, and SHALL count one as covered only as every action: when a case did it and the next capture of that case counts. A deferred binding, and every binding no press proves, as a label's or a link's click, a tool strip item's double click, a column click or a check event, SHALL stay out of reach for the reason it had.

#### Scenario: A double click not yet in a case
- **WHEN** no case double-clicks a list whose `DoubleClick` is bound
- **THEN** the action is uncovered and is not listed as out of reach

#### Scenario: A label's click
- **WHEN** a handler is bound to the `Click` of a label
- **THEN** it is uncovered, and `coverage.json` names it in `outOfReach`
