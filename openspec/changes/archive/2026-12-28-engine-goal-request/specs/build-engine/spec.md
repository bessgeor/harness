## REMOVED Requirements

### Requirement: Only the approved goal is built
**Reason**: A person is asked by the harness and answers in a talk; no approval is kept in the goal's file.
**Migration**: None. No goal has a fingerprint.

## ADDED Requirements

### Requirement: The engine asks a person before it builds a goal
Before each wave, before each repair and before its result counts, the build SHALL compare the goal's file, its intent and its decisions with what a person was last asked about. Without their consent to exactly these it SHALL lay a request with the goal's sentences, the intent and the decisions into the harness's records and wait. After the consent it SHALL go on without repeating finished work. The harness SHALL refuse an answer to a request that is no longer the open one. Line ends SHALL not count as a change.

#### Scenario: A goal nobody was asked about
- **WHEN** the build of a goal starts and no person consented
- **THEN** no wave starts, a request lies in the records, and the build says that it waits for a person

#### Scenario: A changed intent
- **WHEN** the intent, the decisions or the goal's file change after the consent
- **THEN** no further wave starts, and the person is asked again with the new texts

#### Scenario: The person consents
- **WHEN** the person's consent is passed on and the build is started again
- **THEN** it goes on with the next wave, and finished tasks stay finished

#### Scenario: The person wants a change
- **WHEN** the person answers that the goal should be another
- **THEN** the build keeps waiting and names what they said
