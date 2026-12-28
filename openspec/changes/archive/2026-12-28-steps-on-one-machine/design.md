# Design

## One step, one machine

`GoalStepProof.prove` asks the goal host for a place, and the step keeps it (`GoalStep.place`). A desktop counts as free when
it is not paused and its lock can be had five times in ten seconds, since a loop's captures give the lane back between two
cases. `LevelCapture` and `GoalHost.test` get `remoteCommit`, the commit the app was built from, and go to `RemoteDesktop`.

GitHub is no lane of the pool: a lane's environment has to equal the others', and a lane is chosen for each command.

## A remote run

`GitHubRuns` pushes one commit to `loop-desktop/<id>`: the source of the step's commit, the request and the case file, on the
newest commit that the default branch has. It starts `desktop.yml` there, which answers with the run's number, asks for its
state once a minute, fetches the artifact and deletes the branch. The workflow checks out the harness at the commit the loop
runs, so both sides use the same tools. `answer-main.ts` runs the same code as a step here does.

Nothing of the PC goes out except the case file and the loop's change, which it would publish anyway. The settings overlay
is not sent: the project commits one, and a step stays here when it says otherwise than the PC's.

## Environments are never mixed

A run brought here has `machine.json` with the capture runner's fingerprint of its machine. The widening uses only baselines
and retakes of the level run's environment. GitHub brings updates out over days, so a baseline is asked for up to three times.
Without one the step ends as an execution failure, which blames no change.

## When it fails

No answer is no result. The run is started once more, and then this machine does the work and waits for its desktop.

## The original's pictures

The suite takes about four hours with stored pictures of the original and about seven without, and GitHub ends a job after
six. `originals-main.ts` takes each missing case with the released app twice, on four machines side by side, and keeps it
when both are equal. It runs on the default branch, whose cache a step's branch can read and not write.

## Proof

Tests with a real git remote and a made-up GitHub prove the request, the clean-up, the place, the environments and the
fallback. Only runs on GitHub prove the machines, and only the loop on the PC proves its sign-in there.
