# repository-adapter Specification

## Purpose
The file that holds what is true only of the repository the workflow works on, so that the program names no app by heart, and who may change it.

## Requirements

### Requirement: The workflow takes the repository's names from its adapter
`workflow/adapter.json` SHALL hold what is true only of the repository the workflow works on: the name the program gives itself to other tools, the file name of the app's executable, the folder of the original app and the SHA-256 of its executable, the files and folders beside that executable an app reads, the registry key that holds the app's own options with the names there that are no options, the folders the app is compiled from, the folders an app is run with besides, the file its English texts are read from, the name of the program's folder in the user's local application data, and the types of the app whose use opens a window outside the forms under test. The workflow SHALL read it once when it starts and SHALL take these values from it and from nowhere else. An adapter that cannot be read, lacks a value that its project needs, holds an unknown one, or names a folder outside the repository SHALL be a setup error before any step runs.

#### Scenario: The values of this repository
- **WHEN** the workflow starts in this repository
- **THEN** the executable is `ChummerGenSR4.exe`, the original lies in `bin/`, the compiled folders are `Chummer/` and `Core/`, and a source snapshot holds them with `bin/data` and `bin/lang`

#### Scenario: An unknown value
- **WHEN** the adapter holds a value its schema does not know
- **THEN** reading it is a setup error that names the file

#### Scenario: A folder outside
- **WHEN** the adapter names the original's folder as `../bin`
- **THEN** reading it is a setup error

#### Scenario: What the capture runner is told
- **WHEN** the workflow or `npm run parity` starts the capture runner in this repository
- **THEN** the runner gets the executable, its hash, the files beside it and the registry key from the adapter

### Requirement: The loop cannot change the adapter
A repair, a proposal and an ability of the loop SHALL NOT change `workflow/adapter.json` or the code that reads it. Only a person changes them.

#### Scenario: A repair that edits the adapter
- **WHEN** a repair of the loop changes `workflow/adapter.json`
- **THEN** the change is outside its scope and is put back

### Requirement: Prompts take what they say about the app from the adapter
The adapter SHALL hold what prompts say about the app: its name, the name people call it by, what kind of program it is, one sentence on the app and its source folders, what the folders it is run with hold, and what the facts of a character file are, each as one line of text. It MAY hold the one word for what the app keeps in a file; without it prompts SHALL say "document". Every prompt that names the app or its forms or describes it SHALL take these words from the adapter. A text of more than one line, a missing one or an unknown one SHALL be a setup error. Moving these words into the adapter SHALL NOT change the text of any prompt.

#### Scenario: A diagnosis prompt
- **WHEN** a hypothesis job is prompted in this repository
- **THEN** its prompt starts with `ChummerGenSR4 is a Windows Forms character generator.`, as it did before the adapter held the words

#### Scenario: A discovery prompt
- **WHEN** a scenario job is prompted in this repository
- **THEN** its prompt says that build mode opens in frmCreate and career mode in frmCareer, as it did before the adapter held the words

#### Scenario: A description of two lines
- **WHEN** the adapter's kind of program holds a line break
- **THEN** reading the adapter is a setup error

#### Scenario: What the app saves
- **WHEN** a project with an original says that its app keeps a "drawing" in a file
- **THEN** a goal's prompts speak of every saved drawing

### Requirement: The adapter holds the app's forms, its language call and its save proof
The adapter SHALL hold the form a character file opens in for each mode, the receiver and the method the app's code reads a language string with, and the scenario that proves a changed app saves every character file as the original does. Discovery, the interaction inventory and the save proof SHALL take them from it. The scenario's actions SHALL be case file actions, one of them SHALL save the file and open it again, and the last SHALL be a capture; any other scenario SHALL be a setup error.

#### Scenario: The values of this repository
- **WHEN** the workflow starts in this repository
- **THEN** a build mode file opens in `frmCreate` and a career mode file in `frmCareer`, a language string is read with `LanguageManager.Instance.GetString` or `GetString`, and the save proof is the scenario `goal-saves`

#### Scenario: A save proof that does not save
- **WHEN** the adapter's save proof has no action that saves the file and opens it again
- **THEN** reading the adapter is a setup error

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

### Requirement: The adapter holds the class library's project file
The adapter SHALL hold the path of the project file of the app's class library. The check of a met goal SHALL look for long files in that file's folder, and the prompt that has a step written SHALL name that file.

#### Scenario: The prompt of a step
- **WHEN** a step toward a goal is written in this repository
- **THEN** the prompt says to look at `Core/Core.csproj`, as it did before the adapter held the path

### Requirement: A project can have no original app
The values that a comparison with an original needs SHALL be all in the adapter or none of them: the executable, the original's folder and hash, the files beside it, the registry key, the class library's project, the language file and its call, the types that open other windows, the forms, the save proof, and the words of `app` on input folders and fixture files. An adapter with some of them SHALL be a setup error that names each missing one. In a project without them every command SHALL start, and work that captures the app or compares it with an original SHALL be a setup error that says why.

#### Scenario: One value is forgotten
- **WHEN** an adapter with an original lacks its hash
- **THEN** reading it is a setup error that names `originalSha256`

#### Scenario: A project without an original
- **WHEN** the adapter has none of these values
- **THEN** the workflow starts, and `npm run parity` ends as a setup error that says the project declares no original app

### Requirement: A project without an original names its commands
The adapter of a project without an original SHALL hold `commands`: optionally `build`, a program with arguments of which one holds `{output}`, the folder it builds into; `tests`, one or more programs by name, each with an argument that holds `{results}`, the file it writes a JUnit report to; and `minutes`, the time limit of each. The commands SHALL start without a shell, without the harness's keys, in a checkout of the source. An adapter with an original that holds `commands` SHALL be a setup error, and so SHALL be one without either.

#### Scenario: A forgotten mark
- **WHEN** a test command holds no `{results}`
- **THEN** reading the adapter is a setup error that says so

#### Scenario: Two ways to build
- **WHEN** an adapter with an original names commands
- **THEN** reading it is a setup error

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

### Requirement: A project without an original publishes what it reaches
A loop with `--pull-requests` SHALL publish the steps and the met goals of a project without an original in that project's own repository, as it does for one with an original: each as a pull request, merged only once CI's `gate` passed on it. The pull request SHALL name the checks that ran there, and SHALL NOT speak of a comparison with an original, of captures or of saved files.

#### Scenario: A met goal
- **WHEN** a loop with `--pull-requests` meets a goal in such a project, and its checks pass
- **THEN** the project's default branch holds the change and the goal's record, each merged by a pull request of its own

#### Scenario: The project's checks refuse the change
- **WHEN** the project's checks fail on the step's pull request
- **THEN** it stays open, nothing is merged, and the goal's record is not published
