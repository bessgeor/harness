# repository-adapter

## ADDED Requirements

### Requirement: A project without an original names its commands
The adapter of a project without an original SHALL hold `commands`: optionally `build`, a program with arguments of which one holds `{output}`, the folder it builds into; `tests`, one or more programs by name, each with an argument that holds `{results}`, the file it writes a JUnit report to; and `minutes`, the time limit of each. The commands SHALL start without a shell, without the harness's keys, in a checkout of the source. An adapter with an original that holds `commands` SHALL be a setup error, and so SHALL be one without either.

#### Scenario: A forgotten mark
- **WHEN** a test command holds no `{results}`
- **THEN** reading the adapter is a setup error that says so

#### Scenario: Two ways to build
- **WHEN** an adapter with an original names commands
- **THEN** reading it is a setup error
