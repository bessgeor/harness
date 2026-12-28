## ADDED Requirements

### Requirement: A goal's file chooses the engine
A goal whose file names the engine SHALL have its steps planned and built by it. Every other goal SHALL be worked on as before. A step that the engine built SHALL be promoted, recorded and published like any other, and SHALL hold none of the engine's records.

#### Scenario: From the text to the merged change
- **WHEN** a goal names the engine and a person consents to its intent and decisions
- **THEN** a slice is planned, built and checked, and its tasks are merged together as one step

#### Scenario: A goal without the field
- **WHEN** a goal's file names no engine
- **THEN** no part of the engine is started for it

### Requirement: A goal waits for a person across threads
While a person's answer is missing, a thread SHALL end its work on the goal with the reason. The next thread SHALL go on from there and SHALL repeat none of the finished phases.

#### Scenario: Nobody answered yet
- **WHEN** a second thread starts and the person has not answered
- **THEN** no job runs, and the thread says that the goal waits

### Requirement: A failed slice is a rejected step
A slice that gets no plan or cannot be built SHALL be recorded as a rejected step with the reason, and nothing of it SHALL be merged. A check that could not run to its end SHALL be tried again before that.

#### Scenario: The planner finds no task
- **WHEN** the planner says that it knows no task
- **THEN** the step is rejected with that reason, and the next thread plans again without defining the goal again
