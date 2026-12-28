# repository-adapter

## MODIFIED Requirements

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

### Requirement: The workflow's code does not name the app
No file of `workflow/src/` or `parity/src/` SHALL name the app, one of its folders, forms or calls, or a term of its game, in code or in a comment. A workflow test SHALL fail for each line that does and SHALL name the file and the line. No file of `workflow/src/` SHALL speak of a character of the game or of its career mode either, except in the words that the case file's format and existing records hold. An ability of the loop SHALL NOT change that test or the adapter's.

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

#### Scenario: A concept of the game
- **WHEN** a prompt in `workflow/src/` says "every saved character"
- **THEN** the test fails and names that line, while "at most 100 characters" passes
