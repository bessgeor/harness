## ADDED Requirements

### Requirement: A goal protects what lies outside its success
A goal that changes the source SHALL be able to name `guards`, each with what it protects, how work toward the goal could harm that, a check, and when it is taken. The check SHALL be a number that a block for `measure` puts out, with the direction that is better, or a test of one of the goal's test projects. A guard SHALL be refused with the goal, as a setup error, when its name is given twice, when it counts what the goal's own measure counts, when its block is unknown, for another place or in reach of the goal's areas, or when its test is in no test project of the goal. Every job toward the goal SHALL read what its guards protect.

#### Scenario: A guard that repeats the success
- **WHEN** a guard names the goal's own measure with the same values
- **THEN** the goal's file is refused

#### Scenario: A goal without guards
- **WHEN** a goal's file has no `guards`
- **THEN** its steps are judged and its jobs are asked as before

### Requirement: No change makes a guard worse
The harness SHALL count each guard's number before the first change toward the goal and keep it over all threads. It SHALL count a guard for `task` on every task's change before its review, one for `wave` on every step's or wave's whole change before anything opens a window, and all of them on the accepted source before the audit. A number that is worse than the first one by any amount, or that can no longer be counted, SHALL send the change back with both numbers and what the block found, and at the goal's end SHALL keep the goal from being met and go to the planner of the next step. A guard's test SHALL be there before the first step, and SHALL run and pass wherever all tests run and, for `task`, with every task. When a guard does not hold before a thread's first step, the thread SHALL end with that reason and take no step. A block that breaks SHALL stop the thread as a setup error.

#### Scenario: A change harms what a guard protects
- **WHEN** a change raises a number of which less is better from 0 to 2
- **THEN** its developer is told both numbers and what was found, and the change is not accepted

#### Scenario: Harm that only the end shows
- **WHEN** a guard for `finish` is worse once the measure shows nothing left
- **THEN** the goal is not met, and no audit is asked

#### Scenario: A loss between two threads
- **WHEN** a number got worse after a thread ended and before the next one starts
- **THEN** the next thread takes no step, and says which guard does not hold

#### Scenario: A guard's test is dropped
- **WHEN** a change no longer runs a test that a guard names
- **THEN** it goes back with the test's name
