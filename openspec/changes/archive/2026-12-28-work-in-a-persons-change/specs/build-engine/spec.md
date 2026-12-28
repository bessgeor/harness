## ADDED Requirements

### Requirement: A person's change goes into the decisions
When a person who was asked about a goal wants it changed, the harness SHALL have a job change the intent and the decisions as they said, SHALL have the result checked by the engine, and SHALL ask them again about the changed goal. No phase SHALL be done again. A result that changes neither file SHALL be sent back. The job SHALL NOT change the goal's own sentences, folders or measure. When the change cannot be made, both files SHALL be as the person saw them, and the person SHALL be asked again with their words and the reason. Until they consent, nothing SHALL be planned or built.

#### Scenario: A change is made
- **WHEN** a person answers that something should be left out
- **THEN** one job changes the decisions, and a new request shows the changed goal

#### Scenario: A change that only the goal's file can make
- **WHEN** a person wants one of the goal's own sentences to be different
- **THEN** intent and decisions stay as they were, and the request opens again with the reason

#### Scenario: The change needs an answer
- **WHEN** the job asks the person something
- **THEN** no job runs until it is answered, and the same change goes on after that

## MODIFIED Requirements

### Requirement: A goal that needs a person takes no threads
While a person has to answer a question about a goal or has said nothing yet about what they were asked, the loop SHALL start no thread for that goal and SHALL NOT give it up. With `--goals` it SHALL go on with the next ready goal. The goal SHALL be ready again once the person answered, also when they want it changed, or once its file, its intent or its decisions changed. Where the goals stand SHALL be told with the command that shows the question.

#### Scenario: The only goal waits
- **WHEN** a thread ended because a person has to answer, and nothing else is left to do
- **THEN** the loop ends after that one thread and says that the goal needs a person

#### Scenario: Another goal is ready
- **WHEN** a goal needs a person and the loop runs with `--goals`
- **THEN** the loop takes the next ready goal, and takes the first one again once it has its answer
