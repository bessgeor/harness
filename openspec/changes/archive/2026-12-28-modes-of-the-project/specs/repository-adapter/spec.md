## MODIFIED Requirements

### Requirement: The adapter may say where a file names its mode
The adapter of a project with an original MAY hold `savedMode`: the root element of a fixture file, the element directly below it that says the mode the file was saved in, and the mode each text of that element stands for. These modes SHALL be the same as those of `forms`. A mode that only one of the two names SHALL be a setup error that names it. `forms` SHALL name at least one mode, each with the form its files open in. An adapter whose `forms` name several modes and that has no `savedMode` SHALL be a setup error. The workflow SHALL pass the value to the capture runner and SHALL take the modes a project has from `forms` alone.

#### Scenario: Chummer's files
- **WHEN** the workflow starts with the sample project
- **THEN** `False` in `<created>` stands for `build` and `True` for `career`

#### Scenario: A mode without a form
- **WHEN** `savedMode` names the mode `draft` and `forms` does not
- **THEN** reading the adapter is a setup error that names `draft`

#### Scenario: An adapter from before
- **WHEN** `forms` name `build` and `career` and the adapter has no `savedMode`
- **THEN** reading the adapter is a setup error

#### Scenario: One mode
- **WHEN** `forms` name only the mode `plan` and the adapter has no `savedMode`
- **THEN** the adapter is valid, and the capture runner compares no file's mode

### Requirement: The workflow's code does not name the app
No file of `workflow/src/` or `parity/src/` SHALL name the app, one of its folders, forms or calls, or a term of its game, in code or in a comment. A workflow test SHALL fail for each line that does and SHALL name the file and the line. No file of `workflow/src/` SHALL speak of a character of the game either, except in the words that the case file's format and existing records hold. No file of `workflow/src/`, `parity/src/` or `contracts/schemas/` SHALL speak of the app's career mode. An ability of the loop SHALL NOT change that test or the adapter's.

#### Scenario: A form named in the code
- **WHEN** a file of `workflow/src/` compares a class name with `"frmCareer"`
- **THEN** the test fails and names that line

#### Scenario: A plain word
- **WHEN** a comment speaks of the core of a difference
- **THEN** the test passes

#### Scenario: An ability that adjusts the test
- **WHEN** an ability changes `workflow/tests/app-names.test.ts`
- **THEN** the change is refused

#### Scenario: A class of the capture tool
- **WHEN** a file of `parity/src/` declares a class `ChummerUiDriver`
- **THEN** the test fails and names that line

#### Scenario: A mode of the app
- **WHEN** a schema of `contracts/schemas/` lists `career` among a field's values
- **THEN** the test fails and names that line

#### Scenario: A concept of the game
- **WHEN** a prompt in `workflow/src/` says "every saved character"
- **THEN** the test fails and names that line, while "at most 100 characters" passes
