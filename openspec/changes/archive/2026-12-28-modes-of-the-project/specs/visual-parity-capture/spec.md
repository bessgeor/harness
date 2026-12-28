## MODIFIED Requirements

### Requirement: Cases are declared in a validated case file
The capture runner SHALL read its cases from a case file that conforms to `parity-cases.schema.json`. Each character entry SHALL name a fixture path relative to the case file and an explicit mode, one lower-case word. The actions for the files of each mode SHALL stand under the mode's name in `modeActions`. A case file without `modeActions` that holds `<mode>Actions` lists beside its other fields SHALL be read as if they stood there. An entry MAY carry its own `actions`, which replace the mode's actions for that entry, together with a `scenario` name matching `^[a-z0-9][a-z0-9-]*$`; its case is then named `<mode>-<file>@<scenario>` instead of `<mode>-<file>`. The loader SHALL fail when a fixture is missing, when the declared mode is not the one the file says in the element that `--saved-mode` names and by the texts that `--saved-modes` explains, when entries have several modes and these options are not given, when an entry has no actions of its own and `modeActions` has none for its mode, when an included sequence is unknown or included recursively, when an entry has `actions` without `scenario`, `scenario` without `actions` or an empty `actions` list, or when two cases have the same name.

#### Scenario: Mode mismatch
- **WHEN** a character entry declares `build` for a file whose `<created>` element is `True`, which stands for `career`
- **THEN** loading fails with an error naming the entry and both modes
- **AND** no executable is launched

#### Scenario: Sequences are expanded
- **WHEN** a case's actions include a named sequence
- **THEN** the case runs the sequence's actions in place of the include, in order

#### Scenario: An entry with its own actions
- **WHEN** an entry for `rigger.chum` in build mode has `scenario` `pets` and its own actions
- **THEN** the case `build-rigger@pets` runs those actions and not those of `modeActions` for `build`

#### Scenario: Actions without a scenario name
- **WHEN** an entry has `actions` and no `scenario`
- **THEN** loading fails naming the entry

#### Scenario: A case file of the older form
- **WHEN** a case file holds `buildActions` and `careerActions` and no `modeActions`
- **THEN** it gives the same cases as one with both lists in `modeActions`

#### Scenario: Another project's modes
- **WHEN** a drawing's `<state>` is `released`, which stands for `final`, and its entry declares `draft`
- **THEN** loading fails with an error naming the entry and both modes
