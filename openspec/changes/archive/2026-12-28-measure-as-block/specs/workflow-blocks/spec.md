## ADDED Requirements

### Requirement: A goal's measure is a block
A goal that changes the source SHALL be measured by the block for the place `measure` that `measure.tool` of its file names, looked up in the project's list and its packs, and else in the harness's pack `dotnet`. The block SHALL get the built app's folder and the goal's `measure`, and SHALL answer with its report. The harness SHALL measure with it before the first step, after each build of a step, for each met goal that a step has to keep, and in CI. An answer without a report SHALL count as a build that cannot be measured, with its findings as the reason. A block for `measure` SHALL count as one that judges.

#### Scenario: The same numbers
- **WHEN** a library is measured through the block `model-closure`
- **THEN** the report is the one that `Parity.ModelClosure` writes for that library

#### Scenario: The root type is gone
- **WHEN** a step's build no longer has the type that the goal starts from
- **THEN** the step goes back to its developer with that reason

#### Scenario: The tool breaks
- **WHEN** the tool ends with a status that says neither found nor not found
- **THEN** the thread stops with a setup error, and nothing counts as measured
