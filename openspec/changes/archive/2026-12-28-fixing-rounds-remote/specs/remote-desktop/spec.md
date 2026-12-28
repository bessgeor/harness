# remote-desktop

## ADDED Requirements

### Requirement: A thread that repairs has one place
With `remoteDesktop` in the local profile, a thread that does not only cover SHALL choose its place when it starts: this machine while one of its desktop lanes is neither paused nor held, else remote machines, whose environment it then asks for and keeps. Its captures, retake, diagnosis check, repair checks and the levels of its fixes SHALL all be done there. A run of a later piece in another environment SHALL be repeated, at most three times in all, and then count as an execution failure. A captured case in another environment SHALL count within its own run only, and the retake SHALL call its clusters inconclusive. Without an answer the thread SHALL ask again for about six hours and then stop with a setup error; it SHALL NOT go on in the other place.

#### Scenario: A person uses the PC when the round starts
- **WHEN** the thread starts while the desktop lane is paused
- **THEN** its captures and all its checks run on remote machines, also after the person left

#### Scenario: Windows is updated during the round
- **WHEN** three runs of a repair's check come from machines with another environment
- **THEN** the attempt is rejected as an execution failure, and never as passed

#### Scenario: GitHub does not answer at the start
- **WHEN** no remote machine tells its environment
- **THEN** the thread's place is this machine

### Requirement: The app under test goes along
A capture request for a thread, an attempt or a widened fix SHALL hold the files of the app that was built here, and the remote machine SHALL run them without a build. The run SHALL count only when the answer names the SHA-256 of the executable that was sent.

#### Scenario: A repair is checked
- **WHEN** an attempt was built here and its thread's place is remote
- **THEN** the remote machine captures the attempt's cases with that executable

### Requirement: Pieces judged within one run go where a desktop is free
A discovery's scenarios and the comparison of the suite that ends a coverage goal SHALL choose their place for each run, whatever place the thread has.

#### Scenario: Discovery while the PC is used
- **WHEN** a clean round discovers while the desktop lane is paused
- **THEN** its scenarios run on one remote machine with the thread's app

## MODIFIED Requirements

### Requirement: A covering round's desktop work goes where a desktop is free
With `remoteDesktop` in the local profile, a thread that only covers SHALL choose a place for each piece of its desktop work: this machine while one of its desktop lanes is neither paused nor held, else one remote machine. A piece is up to 60 of the planned cases that have no capture yet, a discovery's scenarios, a run of cases measured once more, or the saved characters. The remote machine SHALL make the thread's copy of the original itself, and its runs SHALL count only when the copy's executable has the SHA-256 of the one made here. Each planned case SHALL get a run folder and a record of its own, keyed by the environment that took it, and a later thread SHALL reuse the records of the environment that remote machines had last. The work SHALL stay here when the project's fixtures or the original's folder have edits that no commit holds.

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
