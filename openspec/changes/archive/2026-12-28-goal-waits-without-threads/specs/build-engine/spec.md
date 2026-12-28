## ADDED Requirements

### Requirement: A goal that needs a person takes no threads
While a person has to answer a question about a goal or has not agreed to what they were asked about, the loop SHALL start no thread for that goal and SHALL NOT give it up. With `--goals` it SHALL go on with the next ready goal. The goal SHALL be ready again once the person answered or once its file, its intent or its decisions changed. Where the goals stand SHALL be told with the command that shows the question.

#### Scenario: The only goal waits
- **WHEN** a thread ended because a person has to answer, and nothing else is left to do
- **THEN** the loop ends after that one thread and says that the goal needs a person

#### Scenario: Another goal is ready
- **WHEN** a goal needs a person and the loop runs with `--goals`
- **THEN** the loop takes the next ready goal, and takes the first one again once it has its answer

### Requirement: The engine's goals are worked on by the loop itself
A goal that names the engine SHALL NOT be worked on in a folder of its own beside the loop, so that its questions lie where a person is asked.

#### Scenario: Goals are worked on beside the loop
- **WHEN** the loop works on another goal and a goal of the engine is ready
- **THEN** no loop is started beside it for the engine's goal
