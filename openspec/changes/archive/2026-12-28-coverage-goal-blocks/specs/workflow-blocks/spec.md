## ADDED Requirements

### Requirement: A coverage goal names the blocks it is judged with
A coverage goal SHALL be able to name, in `blocks` of its file, the block for each of `read-fixtures`, `compare-files` and `compare-pictures`. The goal, and any goal that waits for it, SHALL be refused as a setup error before a thread starts when the block that runs at such a place in the project is another one.

#### Scenario: The project got another block
- **WHEN** a coverage goal names a block for `compare-files` and the project's list has another one there
- **THEN** no thread starts, and the message names both
