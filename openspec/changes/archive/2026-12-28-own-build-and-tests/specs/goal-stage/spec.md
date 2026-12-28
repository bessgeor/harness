# goal-stage

## ADDED Requirements

### Requirement: A goal fits its project
A goal's file SHALL be refused before a thread starts when it does not fit the project. With an original, a goal that changes the source SHALL have `acceptance.comparison`. Without one, a goal SHALL not cover an original, have that comparison, or have a sentence proven by it; its tests SHALL be names of the adapter's test commands without a desktop; and at least one test command or one block of its own for `check-task` or `close-wave` SHALL judge its steps.

#### Scenario: The comparison is left out beside an original
- **WHEN** a goal of a project with an original has no `acceptance.comparison`
- **THEN** it is refused

#### Scenario: Nothing would notice
- **WHEN** a goal of a project without an original names no test and no block for its steps
- **THEN** it is refused, though it has a measure

### Requirement: A step without an original is accepted by tests, blocks and review
In a project without an original a step SHALL pass the same phases but the comparison: its rules, the project's build, the goal's measure, every test command of the goal, the blocks of the goal and the review. A test command SHALL run at most three times and pass only in a run with status 0 and a whole JUnit report in which at least one test ran and none failed. It SHALL show at least as many tests as on the accepted source, no more skipped ones, and every test that the plans of this step and of accepted ones named. A plan SHALL name no case and its tests as the report does. The kinds of files a step may change SHALL not be limited inside the goal's folders. Agents SHALL be told of no comparison, screens or saved characters.

#### Scenario: A broken caller
- **WHEN** a change passes the goal's measure and makes a test of the project fail
- **THEN** the developer gets the test's name and message, and no reviewer sees the change

#### Scenario: No report
- **WHEN** a test command ends with status 0 and writes no report
- **THEN** the step goes back to the developer with the end of its output

#### Scenario: A test is skipped
- **WHEN** a change makes the project skip a test that ran before
- **THEN** the step goes back to the developer
