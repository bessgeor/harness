## MODIFIED Requirements

### Requirement: A block is found by its name in three homes
The harness SHALL look a block up by its name in its own list, in the lists of the packs the project names (`workflow/packs/<pack>/blocks.json` in the harness's folder), and in the project's list (`workflow/blocks/blocks.json`). A pack's block SHALL win over the core's and the project's over both, except that no list SHALL replace the standard block of a goal's place. A project without a list SHALL have the core's blocks. An unknown name, a name for another place, a name listed twice, a name in two packs, a missing pack, a missing file of a block and a list that does not match its schema SHALL each be a setup error that names the file or the block.

#### Scenario: The project's block wins
- **WHEN** a pack and the project both list a block `tests`
- **THEN** the project's is used

#### Scenario: A list that replaces the review
- **WHEN** a pack or the project lists a block `develop-review`
- **THEN** reading the lists is a setup error

## ADDED Requirements

### Requirement: A goal names the blocks for its places
A goal that changes the source SHALL be able to name, in `blocks` of its file, the blocks for each of its places. The standard ones SHALL be `develop-review` for `build-task`, `step-checks` for `check-task`, `whole-checks` for `close-wave` and `goal-audit` for `finish`, and a place that the file leaves out SHALL have them. A goal SHALL be refused as a setup error when it names a place without its standard block, names a block that is unknown or for another place, names a block of a pack or a project for `build-task`, or names any such block while one of its areas reaches the project's blocks. It SHALL be refused before a thread builds anything and before a person is asked to approve it.

#### Scenario: A goal without blocks
- **WHEN** a goal's file has no `blocks`
- **THEN** its steps are written, reviewed, checked and proven as if it named the standard ones

#### Scenario: A goal without a proof
- **WHEN** a goal names `[]` for `close-wave`
- **THEN** no thread starts on it, and the message names `whole-checks`

#### Scenario: A misspelled name
- **WHEN** a goal names a block that no list has
- **THEN** no thread starts on it, and the message lists the names there are

### Requirement: A goal's own blocks can refuse work
The harness SHALL run the blocks of packs and of the project that a goal names beside the standard ones: those for `check-task` after a step's quick tests and before its review, also on what the tasks of a wave make together; those for `close-wave` before anything opens a window; those for `finish` before the audit. All blocks of a place SHALL run, on a checkout of the change that nothing else uses. What a `failed` answer finds SHALL go back to the developer of the step, and at the goal's end to the planner of the next step, and the goal SHALL NOT be met. A `passed` answer SHALL NOT stand in for any standard check. A block that breaks SHALL stop the thread as a setup error, and the resumed thread SHALL run it again. Every run's request, answer, output and proof SHALL stay in the thread's folder.

#### Scenario: A block refuses a change
- **WHEN** a block for `check-task` answers `failed`
- **THEN** the developer gets its findings with their files and lines, and no reviewer is asked

#### Scenario: Tasks that do not fit together
- **WHEN** a block passes each task of a wave and refuses their combined result
- **THEN** the wave has no proof

#### Scenario: A block writes into the source
- **WHEN** a block adds a file to its checkout
- **THEN** the file is in no later test and in no commit

#### Scenario: The goal's end
- **WHEN** the measure shows nothing left and a block for `finish` answers `failed`
- **THEN** the goal is not met, no audit is asked, and the next step's planner gets the findings
