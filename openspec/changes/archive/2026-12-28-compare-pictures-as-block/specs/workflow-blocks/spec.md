## ADDED Requirements

### Requirement: Pictures are compared by a block
The compare step of a case SHALL run the one block that the project or its packs list for `compare-pictures`, and else the harness's own of the pack `pictures`, in the CPU pool. The block SHALL get in `input` the run's folder with its pictures, `results.json` and `coverage.json`, whether to read text, and a folder of language data or null. It SHALL leave its report and crops in the run's `compare/` folder and SHALL name in `output.status` the report's status. The harness's block SHALL leave exactly what the comparer leaves by itself. The step SHALL remove an earlier report first, and an answer whose status is not the report's, that passes without `clear` or fails with it, or that leaves no report SHALL be a setup error. The block's entry and files SHALL be part of what identifies a comparison. A block for `compare-pictures` SHALL count as one that judges.

#### Scenario: One changed character
- **WHEN** two pictures differ in one character
- **THEN** the block fails with that picture as its finding, and report and crops are those of the comparer

#### Scenario: A block that writes no report
- **WHEN** a block answers, and only the report of an earlier comparison would lie in the run's folder
- **THEN** the step is a setup error, and nothing is recorded

#### Scenario: A project changes its block
- **WHEN** a file of the project's block changes
- **THEN** the next thread compares its cases again and captures none again for that
