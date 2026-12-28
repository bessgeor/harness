# build-engine

## MODIFIED Requirements

### Requirement: A guard proves that it notices harm
The job that finds a goal's guards SHALL name with each a change of the app that does what the guard is there to notice. Before a person is asked, the harness SHALL make each change alone on a checkout of the accepted source, build it, and take the guard there. A guard that counts SHALL get worse or no longer be countable, and a guard's test SHALL run and fail. Otherwise the answer SHALL go back with the reason, as it SHALL when the change names a file outside the goal's folders or of a test project, replaces a text that is not in its file exactly once, or does not build. In a project without an original, whose test commands say nothing about files, the change SHALL be to the source folders that the adapter declares, and the guard's own test SHALL be among those that fail. The change SHALL be in no accepted source and no branch. The request to a person SHALL say what was broken in the trial of each guard.

#### Scenario: A guard that notices nothing
- **WHEN** a guard's number is the same with its harm as without
- **THEN** the job is told both numbers, and no person is asked yet

#### Scenario: Harm that does not build
- **WHEN** the changed copy does not build
- **THEN** that is no proof that a test noticed it, and the job is told what the build said

#### Scenario: A test changed instead of the app
- **WHEN** a harm edits a file of a test project
- **THEN** it is not made, and the job is told why

#### Scenario: Another test fails
- **WHEN** a project's own test command fails with the harm, but the guard's test is not among the failed ones
- **THEN** the guard did not notice the harm, and the job is told so
