## ADDED Requirements

### Requirement: All tests run once, where tasks land
Before its review a task of the engine SHALL run the tests without windows that its plan names and every test that its developer asks for, with or without windows and in any number, and SHALL go back when one of them is missing or fails. All tests SHALL run on what the tasks of a wave make together. The developer SHALL be told that a full run is triggered later, so that they need not ask for all tests. The reviewer SHALL be told which tests ran.

#### Scenario: A task with a named test
- **WHEN** the developer finished a round and asked for one more test
- **THEN** the named and the asked test run, no other does, and the review follows

#### Scenario: Many tests, or one with a window
- **WHEN** the developer asks for many tests or for one that opens a window
- **THEN** all of them run before the review

#### Scenario: An asked test fails
- **WHEN** a test the developer asked for fails or does not exist
- **THEN** the change goes back with that test named, and is not reviewed

#### Scenario: A test that nobody named
- **WHEN** a task breaks a test that neither its plan nor its developer named
- **THEN** the wave's check finds it, and the engine's repair task gets the failure
