# repository-adapter

## ADDED Requirements

### Requirement: A project can have no original app
The values that a comparison with an original needs SHALL be all in the adapter or none of them: the executable, the original's folder and hash, the files beside it, the registry key, the class library's project, the language file and its call, the types that open other windows, the forms, the save proof, and the words of `app` on input folders and fixture files. An adapter with some of them SHALL be a setup error that names each missing one. In a project without them every command SHALL start, and work that captures the app or compares it with an original SHALL be a setup error that says why.

#### Scenario: One value is forgotten
- **WHEN** an adapter with an original lacks its hash
- **THEN** reading it is a setup error that names `originalSha256`

#### Scenario: A project without an original
- **WHEN** the adapter has none of these values
- **THEN** the workflow starts, and `npm run parity` ends as a setup error that says the project declares no original app

## MODIFIED Requirements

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
