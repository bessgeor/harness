## ADDED Requirements

### Requirement: All tests run once, where tasks land
Before its review a task of the engine SHALL run only the tests without windows that its plan names or its developer asks for, at most five of the latter, and SHALL go back when one of them is missing or fails. All tests SHALL run on what the tasks of a wave make together. The developer and the reviewer SHALL be told which tests ran and that the others run later.

#### Scenario: A task with a named test
- **WHEN** the developer finished a round and asked for one more test
- **THEN** the named and the asked test run, no other does, and the review follows

#### Scenario: An asked test fails
- **WHEN** a test the developer asked for fails or does not exist
- **THEN** the change goes back with that test named, and is not reviewed

#### Scenario: A test that nobody named
- **WHEN** a task breaks a test that neither its plan nor its developer named
- **THEN** the wave's check finds it, and the engine's repair task gets the failure
