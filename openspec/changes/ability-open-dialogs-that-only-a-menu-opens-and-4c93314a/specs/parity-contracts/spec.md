## ADDED Requirements

### Requirement: A case file declares the closing of a dialog
The case file schema SHALL have the action `closeDialog`, which takes no field. A case file that gives it a field SHALL be rejected, naming the action and the field. A case with it SHALL count as acting on the app, so each side gets its own copy of the fixture. Its timing SHALL be recorded as the operation `closeDialog`, apart from `close`, which ends the app.

#### Scenario: A field on the action
- **WHEN** a case file states `closeDialog` with a `control`
- **THEN** it is rejected

#### Scenario: A case file without it
- **WHEN** a case file that does not use `closeDialog` is read
- **THEN** it means what it meant before
