## ADDED Requirements

### Requirement: The adapter may say where a file names its mode
The adapter of a project with an original MAY hold `savedMode`: the root element of a fixture file, the element directly below it that says the mode the file was saved in, and the mode each text of that element stands for. These modes SHALL be the same as those of `forms`. A mode that only one of the two names SHALL be a setup error that names it. An adapter without `savedMode` SHALL stay valid.

#### Scenario: Chummer's files
- **WHEN** the workflow starts with the sample project
- **THEN** `False` in `<created>` stands for `build` and `True` for `career`

#### Scenario: A mode without a form
- **WHEN** `savedMode` names the mode `draft` and `forms` does not
- **THEN** reading the adapter is a setup error that names `draft`

#### Scenario: An adapter from before
- **WHEN** the adapter has no `savedMode`
- **THEN** the workflow starts as before
