## ADDED Requirements

### Requirement: A goal of the engine is met only when all that a person approved is proven
A goal that names the engine SHALL be met only while a person's approval of it holds and every success criterion of the approved intent is proven. The audit at its end SHALL get the approved intent, the decisions and the proofs that the person read, and SHALL say of each criterion whether it holds, what shows it, and whether the goal's measure, the comparison with the original or tests run that check. An answer that leaves out a criterion, approves with an open one, or names no test for a criterion that tests show SHALL be refused. The harness SHALL run the named tests on the accepted source, and a missing or failing one SHALL keep the goal from being met. What is missing SHALL go to the planner and the challenger of the next slice, which SHALL be planned also when the measure has nothing left to count.

#### Scenario: The measure is reached and an approved check is missing
- **WHEN** a slice brings the measure to 0 and the audit finds a criterion without its check
- **THEN** the goal is not met, and another slice is planned from that finding

#### Scenario: A named test is not there
- **WHEN** the audit approves with a test that does not run and pass on the accepted source
- **THEN** the goal is not met, and the finding names the test

#### Scenario: Nobody approved the goal
- **WHEN** the measure of a goal of the engine is 0 and no person agreed to its intent
- **THEN** no audit runs, and the goal goes through the engine's phases to the person
