## ADDED Requirements

### Requirement: Saved steps are compacted only by a person
`npm run steps:compact` SHALL list, for each thread in the workflow's checkpoint file, whether it finished, how many steps are saved and how many of them are still read, and SHALL change nothing. With `--write` it SHALL put what is still read into a new file, compare what every thread reads from both files, and swap them, keeping the old file beside the new one. It SHALL refuse, with nothing changed, while another process has the file open. No other part of the harness SHALL run it or delete a saved step.

#### Scenario: Compact file
- **WHEN** `npm run steps:compact -- --write` runs on a file with a finished and a stopped thread
- **THEN** the finished thread still has its final state and the stopped one resumes where it was
- **AND** the old file is kept unchanged under another name

#### Scenario: File in use
- **WHEN** the loop has the file open
- **THEN** the command exits with status 3 and changes nothing
