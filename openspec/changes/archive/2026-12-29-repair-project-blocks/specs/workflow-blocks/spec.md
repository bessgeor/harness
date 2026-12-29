## MODIFIED Requirements

### Requirement: A block that breaks has judged nothing
A block that cannot start, ends with another status than 0 or from a signal, writes no answer or one that does not match its schema, names proof that is not in the folder of proof, or runs longer than its entry allows SHALL be a setup error that names the block and shows the end of its output. It SHALL never count as passed or as failed work, whatever it wrote before. What a block of the project's own list broke on SHALL be kept in the project's `out/blocks/broken/`: its request, its output, its answer if it wrote one, and the commit it worked on in a checkout made for it; the error SHALL name that folder.

#### Scenario: An answer before a crash
- **WHEN** a block writes `passed` and then ends with status 1
- **THEN** the run is a setup error

#### Scenario: A block that hangs
- **WHEN** a block runs longer than the minutes of its entry
- **THEN** it is stopped, and the run is a setup error that says after how long

#### Scenario: The checkout is gone
- **WHEN** a block broke on a checkout that was removed afterwards
- **THEN** the kept run names the commit, so that the same request can be asked again
