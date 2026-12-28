## MODIFIED Requirements

### Requirement: The combined result of a wave is checked once
The harness SHALL run every check of a goal's step on what all tasks taken in since the accepted source make together: the build, the goal's measure, the met goals, all tests, the saved characters and the comparison with the original. The last wave of a plan SHALL be compared in every case. The harness SHALL keep a proof of all checks only when each passed and every case was compared. Otherwise it SHALL say what failed, and whether a check could not run to its end. Code that passed SHALL NOT be checked again, unless it was compared in a part of the cases and is now the last wave.

#### Scenario: Tasks that fail only together
- **WHEN** two tasks passed alone and a test fails on their combined result
- **THEN** the wave has no proof, and the failure is told

#### Scenario: A disturbed desktop
- **WHEN** a check cannot run to its end
- **THEN** that is no verdict on the code, and the next call checks again

## ADDED Requirements

### Requirement: An early wave compares the cases that show its change
A wave that another wave of the plan follows SHALL be compared in few cases: those that together run every method of the changed files' types which any case runs, before the ones its tasks' plans name. A type without a listed method SHALL count by the types of the files that name it. The harness SHALL compare every case instead, and say why, when it does not know which methods the cases run, a changed file of the app is not C# or cannot be read, no listed method has to do with it, or no case runs what is changed. A step that was compared in a part of the cases SHALL NOT be promoted.

#### Scenario: A change that one case shows
- **WHEN** the first of two waves changes a class that only one case runs
- **THEN** that wave is compared in this case and leaves no proof of all checks, and the second wave is compared in every case

#### Scenario: A changed project file
- **WHEN** an early wave changes a project file of the app
- **THEN** it is compared in every case
