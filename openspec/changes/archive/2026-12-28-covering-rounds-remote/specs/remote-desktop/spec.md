## ADDED Requirements

### Requirement: A covering round's desktop work goes where a desktop is free
With `remoteDesktop` in the local profile, a thread that only covers SHALL choose a place for each piece of its desktop work: this machine while one of its desktop lanes is neither paused nor held, else one remote machine. A piece is up to 60 of the planned cases that have no capture yet, a discovery's scenarios, a run of cases measured once more, or the saved characters. The remote machine SHALL make the thread's copy of the original itself, and its runs SHALL count only when the copy's executable has the SHA-256 of the one made here. Each planned case SHALL get a run folder and a record of its own, keyed by the environment that took it, and a later thread SHALL reuse the records of the environment that remote machines had last. The work SHALL stay here when the project's fixtures or the original's folder have edits that no commit holds. A thread that repairs SHALL keep its captures here.

#### Scenario: A person uses the PC during a round
- **WHEN** 320 cases are left to capture and the desktop lane is paused
- **THEN** the next 60 are captured on one remote machine, and the round looks at the desktop again before the next ones

#### Scenario: The person leaves
- **WHEN** a remote run ended and the desktop is free
- **THEN** the next case is captured on this machine

#### Scenario: Another copy
- **WHEN** the remote machine's copy of the original has another SHA-256 than the one made here
- **THEN** its runs are not used, the log says so, and this machine does the work

#### Scenario: No answer
- **WHEN** two remote runs in a row bring no answer
- **THEN** this machine does the work, and remote machines are asked again after an hour
