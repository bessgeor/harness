# Design

## One place for a thread that repairs

Triage clusters differences across cases by their pixels, the retake asks whether a difference comes back, and a repair passes
when it is gone. In another environment text is drawn otherwise, so a real difference could seem to be gone, or one cluster
become two with a diagnosis each. So the thread's start asks a remote machine for its environment (a request without a capture,
about three minutes) and keeps it as `remoteEnvironment` beside its other fingerprints; `environment` stays this machine's.
A round that started here stays here, also when the person comes back.

Steps toward a goal go on choosing for themselves: they take their own baselines when their place is not the thread's.

## The app goes along

The app's build is not reproducible, and a thread requires one candidate for all its runs. The files of the build without its
symbols are 3 to 4 MB, so they lie in the pushed commit, whose branch is deleted afterwards. The answer names the SHA-256 of the
executable it ran, which must be the one sent. A build there would also need a commit for every attempt.

## Another environment

GitHub updates its machines about every week, and for some days old and new ones answer.

- A captured case is judged within its own run, so it counts wherever it was taken, under a record of that environment. When its
  environment is not the thread's, the retake calls its clusters inconclusive instead of asking the wrong machine.
- Every later piece is repeated up to three times until the environment is the thread's. After that its run counts as an
  execution failure (status 2), which never drops a cluster, passes a repair or accepts a fix. The next round starts anew.

## No answer

The thread cannot go on here. It asks again after 10, 30 and then every 60 minutes, and stops with a setup error after about
six hours, as it would without a desktop.
