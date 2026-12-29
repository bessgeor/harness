## ADDED Requirements

### Requirement: The harness breaks a copy for each trial of a task
A task of a plan MAY name up to eight trials, each a sentence on what is broken on purpose and what fails then. Its developer SHALL give for each the edits that make the break, the check that has to fail (the app's build or a test project without windows, with the tests to run), and words that the failure has to say. After the task's own checks passed, the harness SHALL make each break on a copy of the change and run its check. While a check passes, or fails without these words, the task SHALL go back to its developer with what the check said. A changed break SHALL be tried again also when the code stayed the same. Nothing of a trial SHALL reach the change.

#### Scenario: A break goes unnoticed
- **WHEN** a trial's check still passes with its break
- **THEN** the task goes back before any review, and its developer is told which trial it was

#### Scenario: Every break is noticed
- **WHEN** each check fails with the words expected of it
- **THEN** the reviewer sees the breaks and what they showed, and the change handed over holds none of them

### Requirement: A plan asks developers only for what they can do
The harness SHALL refuse a plan whose task asks its developer to run something or to write into the task's Log or the engine's records, SHALL name the sentence, and SHALL tell the planner to name trials instead.

#### Scenario: A proof by hand
- **WHEN** an acceptance criterion says that the Log holds the result of a build
- **THEN** the plan goes back to its planner before it is challenged

### Requirement: Trials count at the goal's end
The trials that the tasks of accepted steps passed SHALL be kept in the goal's history and SHALL be shown to the audit at the goal's end. The audit MAY name them as what shows a criterion, and only when there are any.

#### Scenario: A criterion asks for a failing build
- **WHEN** a success criterion says that a build fails with a planted violation, and a task passed such a trial
- **THEN** the audit may rest the criterion on it
