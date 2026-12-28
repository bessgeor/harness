## ADDED Requirements

### Requirement: Saved files are compared by a block
Whether a build saved a file as the original or the accepted build did SHALL be decided by the one block that the project or its packs list for `compare-files`, and else by the harness's own of the pack `files`. The block SHALL get in `input.pairs` the name of each pair and the full paths of the file expected and of the file at hand, and SHALL name in `output.differing` each pair that differs, with what to show the developer. The harness SHALL itself count a file that only one side has as a difference and hand over only pairs that both exist. An answer that passes with a difference, fails without one, or names a pair that was not asked about SHALL be a setup error. The harness's block SHALL ignore the encoding and line endings, SHALL compare generated IDs by where they recur, and SHALL count every other character. A block for `compare-files` SHALL count as one that judges.

#### Scenario: New IDs at each save
- **WHEN** two files differ only in their IDs, and each ID recurs at the same places
- **THEN** they are the same

#### Scenario: A reference to another ID
- **WHEN** one file refers to an ID where the other refers to a different one
- **THEN** they differ

#### Scenario: The build saved no file
- **WHEN** the original saved a file and the build did not
- **THEN** it counts as a difference, whatever the block says

#### Scenario: An unclear answer
- **WHEN** a block answers `passed` and names a pair that differs
- **THEN** the thread stops with a setup error, and nothing counts as the same
