## MODIFIED Requirements

### Requirement: Only a program that CI passed on is taken in
The loop SHALL merge a commit of the default branch that brings a newer program into the checkout, or into a further goal's folder that runs its own program, only when CI's `gate` passed on that commit. While it has not passed on the newest one, the loop SHALL take the newest earlier commit it passed on, or else keep its program, log why, and look again after the next thread or failure. It SHALL NOT stop for that alone: between two threads it SHALL go on with the next thread, and after a failure it SHALL go on as while a proposal is open. A merged proposal SHALL be recorded as merged only once its program is taken in. While CI has not ended, no repair and no new ability SHALL be started from the older program; a commit that CI refused SHALL hold up neither, except a repair of a failure that a merged repair answers already. Between two threads it SHALL look for such a commit whether or not an ability, a repair or a tool is due, and again after work on an ability that held up the next thread. It SHALL leave its program as it is while work on an ability goes on beside the threads.

#### Scenario: A merge whose CI still runs
- **WHEN** a thread ended and CI has not ended on the default branch's newest commit, which brings a newer program
- **THEN** the loop runs the next thread with its program, and its log says that the CI of that commit has not ended

#### Scenario: A merge that breaks something
- **WHEN** CI refused the newest commit and passed on the one before it, and both bring a newer program
- **THEN** the loop takes in the one before it

#### Scenario: GitHub does not answer
- **WHEN** the state of CI cannot be read
- **THEN** the loop keeps its program and goes on

#### Scenario: Nothing else is due
- **WHEN** a thread ended, no ability is due, and CI passed on a newer program
- **THEN** the loop takes it in before the next thread

#### Scenario: CI passes while an ability is worked on
- **WHEN** an ability is worked on between two threads and gives up, and CI passed on a newer program meanwhile
- **THEN** the loop takes that program in before the next thread
