## ADDED Requirements

### Requirement: Keys are pressed on a named control
A case action of type `pressKey` SHALL name a `control` and, as `item`, the key: exactly `Delete`, `Up`, `Down`, `Escape` or `Space`. The control SHALL be on the active window as for `click`. `Delete` and `Space` SHALL take a tree view, and `Up`, `Down` and `Escape` an edit box. The runner SHALL give the control the keyboard focus and SHALL press and release the key once, as one input. It SHALL press only when the window that had the control is still the active one and in the foreground, the control has the focus, and no Shift, Ctrl, Alt or Windows key and none of the five keys is held down.

The action SHALL succeed only when the key had its effect within 5 s: after `Delete` another window is active, or the tree has another number of nodes or another selected node; after `Space` another window is active, or the check box of the node that was selected changed; after `Up` or `Down` the selection of a list box, list view or tree view of the same window changed; after `Escape` another window is active. A moved caret or focus SHALL be no effect.

An action SHALL fail when no control has the name; when the control is not of the kind the key takes (`wrong-type`); when a tree has no selected node, before it gets the focus (`no-item`); when the press had no effect (`no-change`), after any pop-up menu it opened was closed; when `Up` or `Down` made another window active; and, with nothing pressed, when a condition of the press does not hold. The failure for a held key SHALL have a reason that starts with `keyboard:`.

#### Scenario: A node deleted
- **WHEN** a case performs `pressKey` with `Delete` on a tree view with a selected node that the app removes on that key
- **THEN** the key is pressed once and the action succeeds when the tree has one node fewer or the app asks first

#### Scenario: A tree without a selection
- **WHEN** a case performs `pressKey` with `Delete` on a tree view that has no selected node
- **THEN** the action fails with the kind `no-item` and nothing is pressed

#### Scenario: A key that does nothing
- **WHEN** a case performs `pressKey` with `Down` on a search box whose list has one row, which is selected
- **THEN** the action fails with the kind `no-change`

#### Scenario: A key held down
- **WHEN** a Shift key is held down as the action is about to press
- **THEN** the action fails with a `keyboard:` reason, nothing is pressed and the side runs again

## MODIFIED Requirements

### Requirement: The pointer position does not decide captures
Once the app's main window is maximized and its bounds are stable, the capture runner SHALL move the mouse pointer to the middle of the window's title bar, before the startup delay. Before each capture it SHALL check that the pointer is still there; if it is not, or if it cannot be moved or read, the capture action SHALL fail with a reason that starts with `pointer:`. A side that such a failure stopped, or a `keyboard:` failure for a held key, or a `window-activation:` failure while the app's window existed and responded and the foreground window was none or one of another process other than the Windows crash dialog, or a failure because another process' dialog disabled the app's window, SHALL run again, up to three times, after the pointer has rested for 10 s or 2 minutes have passed: its captures and UI trees SHALL be deleted, the character copy restored from the fixture and the app started anew. The side's outcomes SHALL be those of its last run, and the summary SHALL list the failures of the interrupted runs in the side's `interruptions`. No other failure SHALL be repeated. The cache key's format version SHALL change whenever this placement changes.

#### Scenario: Pointer left over a control
- **WHEN** the pointer rests over a button or a text box of the app's window before a side starts
- **THEN** the side's captures show no hover effect of that position

#### Scenario: Pointer moved during a side
- **WHEN** the pointer leaves its spot on the title bar before a capture
- **THEN** that capture action fails with a `pointer:` reason naming both positions
- **AND** the side runs again from the original character once the pointer rests, with that failure in its `interruptions`

#### Scenario: Pointer moved in every run
- **WHEN** the pointer stops the side and all three repeats
- **THEN** the side is failed with the last run's `pointer:` reason and three `interruptions`

#### Scenario: Another program in the foreground
- **WHEN** a window of another program keeps the foreground while the runner activates the app's window
- **THEN** the side runs again, and its `interruptions` name that window

#### Scenario: A window of the app in the foreground
- **WHEN** another window of the app itself keeps the foreground
- **THEN** the side is failed with the `window-activation:` reason and does not run again

#### Scenario: The app crashed
- **WHEN** the app's window is gone or does not respond when its activation fails
- **THEN** the side is failed with a reason that says so and does not run again, whatever window is in the foreground

#### Scenario: Another program's dialog on the app's window
- **WHEN** another program shows a dialog that the app's window owns and that disables it, such as the Windows sign-in prompt
- **THEN** the runner neither captures that dialog nor sends it input, the action fails with a `window-activation:` reason that names it, and the side runs again

### Requirement: Runs are staged in a run-scoped folder with the canonical settings
Each run SHALL create `out/runs/<runId>/` and stage both executables there, each with copies of the files and folders named with `--support-files` from the canonical executable's folder, and with copies of the fixtures. Both staged `settings` folders SHALL also get the settings files of `parity/fixtures/settings/`, before any overlay; one with the name of a canonical settings file SHALL be a setup error. Both executables SHALL load the staged fixture copies. A case whose actions hold `setValue`, `click`, `selectItem`, `contextMenu`, `openMenu`, `invokeMenu`, `pointerClick`, `doubleClick`, `pressKey`, `answerMessageBox` or `saveReload` SHALL get one copy of its fixture per side, so that neither side opens a file the other changed; every other case SHALL have one copy for both sides. Nothing the run writes SHALL land outside `out/runs/<runId>/`, except the app's own registry key. A named file or folder that is missing SHALL be a setup error.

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
