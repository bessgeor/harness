## ADDED Requirements

### Requirement: Every goal's research looks outside the project
Each intent SHALL ask which tools and practices from outside the project can prove the goal and keep it true, and how others do such work, and research SHALL answer both. The questions SHALL name no solution. Decisions that weigh no option from outside the project SHALL go back to their job.

#### Scenario: The way seems clear
- **WHEN** an intent leaves the standing questions out
- **THEN** it goes back to its job with the missing questions

#### Scenario: Only the project's own means
- **WHEN** no decision and no option it beat comes from outside the project
- **THEN** the decisions are refused with that reason

### Requirement: A person sees the key decisions, the proof and what keeps it first
A person's request SHALL hold the goal's key decisions, each with its reason and the options it beat, and for each success criterion what proves it and what keeps it true after the goal. They SHALL be shown before the intent, SHALL be written again when the goal changes, and an answer SHALL hold only for exactly these.

#### Scenario: A goal is shown
- **WHEN** a goal that waits for a person is shown
- **THEN** its key decisions and the proof of each criterion come before the intent

#### Scenario: A criterion without proof
- **WHEN** the proofs are fewer than the success criteria
- **THEN** the decisions go back to their job
