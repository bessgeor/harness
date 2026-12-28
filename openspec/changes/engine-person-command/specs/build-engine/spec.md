## MODIFIED Requirements

### Requirement: Only a person's own questions reach a person
A job that defines or decides SHALL be able to ask a person questions with possible answers. The harness SHALL keep them in the goal's records, and the work SHALL wait, without running a job, until each has an answer there.

#### Scenario: A question is open
- **WHEN** the work is run again before every question has an answer
- **THEN** no job runs, and each question lies in the records once and still open

#### Scenario: Everything is answered
- **WHEN** the last answer is there
- **THEN** the same phase goes on, and its job gets the questions with their answers

## ADDED Requirements

### Requirement: A command shows a person's part and takes the answers
`npm run person` SHALL list the goals that wait for a person and for what, SHALL show the open questions of a goal and its open request whole, and SHALL take the person's answers to either from a file. It SHALL run no model. An answer to something that is not open SHALL be refused, and SHALL change nothing.

#### Scenario: A goal with open questions
- **WHEN** a goal has two questions and one of them is answered
- **THEN** the goal is still listed, and only the other question is shown

#### Scenario: A goal that is ready to be planned
- **WHEN** a goal's intent and decisions wait for a person and their consent is passed on
- **THEN** the engine may go on with exactly the goal that was shown

#### Scenario: An answer to no open question
- **WHEN** a file answers an open question and one that nobody asked
- **THEN** neither is taken, and the command ends with 3
