## ADDED Requirements

### Requirement: A build works beside other project folders of its repository
A build SHALL record its tasks for the project folder that it was started for, also when the repository has further folders of the engine, such as the goal's own, those of earlier slices and those of other goals. The harness SHALL reach this without changing a file of the engine. Before a round it SHALL give up the folder of a task that was made but in which no command was ever started, and the task SHALL start again.

#### Scenario: A goal is defined and then built
- **WHEN** a goal with a folder of its own is built in slices with two tasks side by side each, beside the folder of another goal
- **THEN** every task lands and is recorded for its slice, and nothing is recorded for the other folders

#### Scenario: A stop between a task's folder and its start
- **WHEN** a build goes on after it stopped with a task's folder that the engine has no record of
- **THEN** the folder is given up, the task starts again and lands, and the approved plan stays
