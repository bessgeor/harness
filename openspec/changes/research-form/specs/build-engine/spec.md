## ADDED Requirements

### Requirement: Research goes back only for what its job has to say
The harness SHALL write into each research file the questions it answers, and SHALL send all files that the engine's check refuses back in the same try, each to its own job.

#### Scenario: A question copied with its tag
- **WHEN** a research file repeats its questions with the tag of the intent
- **THEN** the file passes without another job

#### Scenario: Two files at fault
- **WHEN** the check refuses two of three research files
- **THEN** both jobs run again in one try, and the third does not
