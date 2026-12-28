## ADDED Requirements

### Requirement: Menu items a path can tell are counted as missing until a case opens them
The coverage SHALL count a menu item that an opened path can show as not covered, not as one that can never be seen, and SHALL count the `DropDownOpening` of an item whose drop-down `openMenu` can open and the `Click` of an item `invokeMenu` can invoke as actions a case can do. A drop-down with an item whose text the code writes, as the File menu with its recent files, an unsafe binding and an item right on a menu strip SHALL stay out of reach for the reasons they had.

#### Scenario: A menu nothing has opened
- **WHEN** no case opens a drop-down whose items a path can tell
- **THEN** its items are uncovered and are not listed as out of reach for having no window

#### Scenario: The File menu
- **WHEN** a drop-down holds an item whose text the code writes
- **THEN** none of its items is counted as one `openMenu` can show
