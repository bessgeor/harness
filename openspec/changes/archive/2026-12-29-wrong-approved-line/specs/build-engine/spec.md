## ADDED Requirements

### Requirement: An approved line that the code contradicts goes back to the person
A developer or a planner that finds a line of the approved goal to be untrue of today's code SHALL name the line, what the code does and how the line would be true, and SHALL NOT work around it. The harness SHALL then have a job check that in the code. When the line is wrong, the job SHALL correct it in the intent and the decisions without changing the number of success criteria, and the person SHALL be asked to approve the goal again, with what the code does, every line that is gone and every line that is new. No plan and no build SHALL go on before they agree. The goal's guards SHALL stay as they were approved, and no step of the thread SHALL be used up. When the line is right, both files SHALL stay as they were approved, and the step SHALL be given up with the job's reason.

#### Scenario: A developer finds a wrong line
- **WHEN** the developer of a task says that an approved line is not true of the code, and the job that checks it agrees
- **THEN** the thread ends without a used step, and the person's request shows the old and the new line

#### Scenario: The line is right
- **WHEN** the job that checks the line finds it to be true
- **THEN** the approval stays valid, no person is asked, and the step is given up with that reason

### Requirement: An approved plan outlasts a correction
The plan that a wrong line stopped SHALL be kept as it was approved. The first slice after the person agreed to the correction SHALL start from it: its planner SHALL get the plan's files, the lines that changed and what the harness's checks find in the plan, and SHALL change only what follows from these. The new plan SHALL pass every check and the challenge like any other.

#### Scenario: The person agrees
- **WHEN** the person agrees to a corrected goal whose plan a wrong line had stopped
- **THEN** the next slice is planned from that plan, and its tasks are built

### Requirement: A given-up build leaves nothing in the way of the next one
Before a new slice is opened, the harness SHALL take away the checkouts, branches and marks that the tasks of an earlier build left in the repository. It SHALL remove only checkouts in its own folder for them, and what the tasks had done SHALL stay on the harness's own branches.

#### Scenario: The first task was given up
- **WHEN** a build ended while its tasks had checkouts of their own, and the next slice has tasks with the same numbers
- **THEN** the new tasks start and land
