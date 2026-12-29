# workflow-blocks Specification

## Purpose
Let a goal and the harness name the blocks they work with, and let a project bring blocks of its own that the harness runs without linking their code.

## Requirements

### Requirement: A block is found by its name in three homes
The harness SHALL look a block up by its name in its own list, in the lists of the packs the project names (`workflow/packs/<pack>/blocks.json` in the harness's folder), and in the project's list (`workflow/blocks/blocks.json`). A pack's block SHALL win over the core's and the project's over both, except that no list SHALL replace the standard block of a goal's place. A project without a list SHALL have the core's blocks. An unknown name, a name for another place, a name listed twice, a name in two packs, a missing pack, a missing file of a block and a list that does not match its schema SHALL each be a setup error that names the file or the block.

#### Scenario: The project's block wins
- **WHEN** a pack and the project both list a block `tests`
- **THEN** the project's is used

#### Scenario: A list that replaces the review
- **WHEN** a pack or the project lists a block `develop-review`
- **THEN** reading the lists is a setup error

### Requirement: A pack's or a project's block runs as a separate program
The harness SHALL start such a block as a program of its own, in the folder of its list, with the paths of a JSON request and of the JSON answer it has to write as its last two arguments, and SHALL NOT import its code. The request SHALL hold a schema version, the block's name, the place, the folders of the project, of the work and of the proof, and the task and the goal's sentences where the place has them. The answer SHALL say `passed` or `failed`, list findings with their place in the code and name the files of proof. The request, the answer, the output and the proof SHALL stay in the run's folder, and a folder of an earlier run SHALL be refused.

#### Scenario: A block that finds something
- **WHEN** a block ends with status 0 and answers `failed` with a finding
- **THEN** the caller gets that answer, and the run is no error

#### Scenario: A failed answer without a reason
- **WHEN** a block answers `failed` without a finding
- **THEN** the run is a setup error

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

### Requirement: A block gets no keys
A block's environment SHALL hold no variable whose name says that it holds a key, token, secret, password or credential, and none that bills a model job to another account.

#### Scenario: A key in the environment
- **WHEN** the harness runs with `ANTHROPIC_API_KEY` set
- **THEN** a block does not see it

### Requirement: Whether a block judges follows from its places
A block for one of a goal's places (`build-task`, `check-task`, `close-wave`, `finish`) SHALL count as one that judges work. Only a block that does nothing but read fixture files (`read-fixtures`) SHALL NOT.

#### Scenario: A block for two places
- **WHEN** a block is listed for `read-fixtures` and `finish`
- **THEN** it counts as one that judges

### Requirement: The loop cannot change how blocks are found and run
A repair, a proposal and an ability of the loop SHALL NOT change the code that finds and runs blocks, its tests, or a list of blocks.

#### Scenario: A repair that edits the project's list
- **WHEN** a repair changes `workflow/blocks/blocks.json`
- **THEN** the change is out of its reach

### Requirement: The project's block reads its fixture files
Discovery SHALL take what a fixture file says from the one block that the project or its packs list for `read-fixtures`. The block SHALL get the files in `input.files`, each with the path to read and the path it was copied from, and SHALL give in `output.facts` an object with at least one fact for each file, in the same order. The harness SHALL pass the facts on by the names the block gives them and SHALL NOT read a meaning into them. No such block, several of them, a `failed` answer, or facts of another number of files SHALL be a setup error; for a failed answer it SHALL hold every finding. Discovery SHALL ask for the facts of the files it shows before it builds anything.

#### Scenario: The characters of this repository
- **WHEN** discovery seals a context in this repository
- **THEN** each fixture's facts are those that `workflow/blocks/character-facts.mjs` read, the same as before it was a block

#### Scenario: Two broken files
- **WHEN** two fixture files lack an element the reader needs
- **THEN** discovery ends with a setup error that names both, before the build

#### Scenario: A project without a reader
- **WHEN** the project lists no block for `read-fixtures`
- **THEN** a discovery that shows fixture files is a setup error that says where to list one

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

### Requirement: Any block can measure a goal
A goal that changes the source SHALL be able to name in `measure.tool` any block that the project or its packs list for `measure`, with `use`, what one use is, and `values` for the block. The block SHALL get the goal's `measure`, the built app's folder, and as its work folder a checkout of exactly the commit that is measured, and SHALL answer with every use that is left and where it lies. The harness SHALL refuse the goal before a thread starts when no such block is listed or when one of the goal's areas reaches the project's blocks. The goal SHALL count as reached only without a use, a step SHALL leave fewer uses unless its plan calls it preparatory and never more, and a met goal SHALL be broken by any use. An answer that passes with uses, fails with none, or passes without a report SHALL be a setup error. The agents SHALL be told what a use is in the goal's own words.

#### Scenario: A project that is no .NET app
- **WHEN** a goal names a block of the project that counts words in its source
- **THEN** the goal is measured by it before the first step and after each

#### Scenario: More uses than before
- **WHEN** a step leaves more uses, preparatory or not
- **THEN** it goes back to its developer with both numbers

#### Scenario: An unknown measure
- **WHEN** a goal names a measure that no list has
- **THEN** no thread starts on it

### Requirement: A coverage goal names the blocks it is judged with
A coverage goal SHALL be able to name, in `blocks` of its file, the block for each of `read-fixtures`, `compare-files` and `compare-pictures`. The goal, and any goal that waits for it, SHALL be refused as a setup error before a thread starts when the block that runs at such a place in the project is another one.

#### Scenario: The project got another block
- **WHEN** a coverage goal names a block for `compare-files` and the project's list has another one there
- **THEN** no thread starts, and the message names both
