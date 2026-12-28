## ADDED Requirements

### Requirement: Nodes, rows and pictures are pressed with the mouse
A case action of type `pointerClick` SHALL name a `control` and, for a tree view, the `item` that is the text of one of its nodes; without `item` it SHALL press on a picture, and SHALL refuse any other control of the name with `wrong-type` before the pointer moves. A picture is a window of no native class, with no window inside it, that UI Automation calls a pane or an image; an empty panel or a control that draws itself cannot be told from one and is pressed like one. A `doubleClick` SHALL name a `control` and an `item`, the text of a node of a tree view or of a row of a list box or list view (its first column). The control SHALL be on the active window as for `click`, and a text SHALL name the first node or row, in the control's own order, whose text is exactly it. The runner SHALL bring that node or row into view, opening the nodes it lies under, and SHALL press the primary mouse button, honouring swapped buttons, in the middle of the part of its label in view, or without `item` in the middle of the first picture of the name that the mouse reaches: once for `pointerClick`, twice in one input for `doubleClick`. It SHALL press only when the point lies inside the active window, the window under it is the control or a child of it, the control itself finds the wanted row there and the app's window is in the foreground. That the pointer is still at the point SHALL be the last check before the press, and SHALL be checked again right after it. Two actions SHALL never make one double click. After a press the pointer SHALL go back to its spot on the title bar, also after a failure, and the action SHALL wait until no tooltip with a text is left.

An action SHALL fail when no control has the name; when the control does not take the action (`wrong-type`); when no node or row has the text (`no-item`); when the mouse does not reach the place; when the node of a `pointerClick` was selected before (`no-change`, with nothing pressed) or is not selected afterwards (`no-change`); and when after a `pointerClick` on a picture or a `doubleClick` the same window stays active for 5 s (`no-change`), after any pop-up menu the press opened was closed. A mouse button held down or a pointer moved away SHALL fail it with a reason that starts with `pointer:`, after which the side runs again as for every such failure.

#### Scenario: A row out of view
- **WHEN** a case performs `doubleClick` on a list with the text of a row that is scrolled out of view, and its double click opens a dialog
- **THEN** the row is scrolled into view and double-clicked once, the dialog is the active window and the pointer is back on the title bar

#### Scenario: A node selected by the press
- **WHEN** a case performs `pointerClick` on a tree view with the text of a node that is not selected
- **THEN** the tree receives one button press on that node, which is then selected, and no double click

#### Scenario: A node already selected
- **WHEN** a case performs `pointerClick` on the selected node of a tree view
- **THEN** the action fails with the kind `no-change` and nothing is pressed

#### Scenario: A label pressed as a picture
- **WHEN** a case performs `pointerClick` without `item` on a label or a button
- **THEN** the action fails with the kind `wrong-type` and nothing is pressed

#### Scenario: The mouse moved during a press
- **WHEN** somebody moves the mouse before or while the button is pressed
- **THEN** the action fails with a reason that starts with `pointer:`, and nothing is pressed if the move came before

#### Scenario: A press that opens nothing
- **WHEN** a case performs `pointerClick` without `item` on a picture whose click does nothing
- **THEN** the action fails with the kind `no-change`
- **AND** the pointer is back on the title bar

## MODIFIED Requirements

### Requirement: Runs are staged in a run-scoped folder with the canonical settings
Each run SHALL create `out/runs/<runId>/` and stage both executables there, each with copies of the files and folders named with `--support-files` from the canonical executable's folder, and with copies of the fixtures. Both staged `settings` folders SHALL also get the settings files of `parity/fixtures/settings/`, before any overlay; one with the name of a canonical settings file SHALL be a setup error. Both executables SHALL load the staged fixture copies. A case whose actions hold `setValue`, `click`, `selectItem`, `contextMenu`, `openMenu`, `invokeMenu`, `pointerClick`, `doubleClick`, `answerMessageBox` or `saveReload` SHALL get one copy of its fixture per side, so that neither side opens a file the other changed; every other case SHALL have one copy for both sides. Nothing the run writes SHALL land outside `out/runs/<runId>/`, except the app's own registry key. A named file or folder that is missing SHALL be a setup error.

#### Scenario: Committed files are untouched
- **WHEN** a run completes
- **THEN** `git status` shows no change to tracked files

#### Scenario: Saving case
- **WHEN** a case with `saveReload` runs on both sides
- **THEN** the candidate side opens a copy of the repository fixture, not the file the canonical side saved

#### Scenario: A clicking case
- **WHEN** a case whose only acting action is a `click` runs on both sides
- **THEN** each side opens its own copy of the repository fixture

#### Scenario: A fixture with its own settings
- **WHEN** a case's character names `optional-rules.xml`, which is in `parity/fixtures/settings/`
- **THEN** both executables open the character with that settings file
