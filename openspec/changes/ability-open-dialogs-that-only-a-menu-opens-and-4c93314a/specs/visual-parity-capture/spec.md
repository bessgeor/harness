## ADDED Requirements

### Requirement: A dialog is closed without a button
A `closeDialog` action SHALL send the active window the message that closes it, as Alt+F4 does, without the pointer, the keyboard or a button, so that a modal dialog gives Cancel. When the active window is the main window or a message box, it SHALL fail as the wrong type and SHALL send nothing. It SHALL be performed when the dialog is gone or another window is active, as a question the dialog asks while closing, which a later `answerMessageBox` answers. It SHALL fail as no change when the dialog is still the active window after a limit. The call that opened the dialog SHALL still be waited for once the dialog is closed.

#### Scenario: A dialog without a control box
- **WHEN** `closeDialog` runs while a modal dialog without a title bar button is active
- **THEN** the dialog closes with Cancel and its owner is active again

#### Scenario: A dialog that refuses to close
- **WHEN** the dialog cancels its closing
- **THEN** the action fails as no change

#### Scenario: No dialog is open
- **WHEN** `closeDialog` runs while the main window is active
- **THEN** the action fails as the wrong type and nothing is sent
