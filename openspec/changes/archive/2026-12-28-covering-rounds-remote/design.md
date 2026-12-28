# Design

## The place is chosen per piece, not per round

A round that covers has the original on both sides of every capture: the released app beside a copy of it that notes its
methods. Each case is judged within its own run, on one machine. Nothing in such a round compares pictures of two runs: it has
no retake, diagnosis, repair or widening. So its pieces may come from different machines, and the desktop here is used again as
soon as it is free. A whole round in one place would keep it on GitHub for hours after the person left the PC, or make a
round that started here wait again.

A round that repairs does compare across runs (check captures, repair checks, baselines), so it stays here.

## Batches

`CaptureStep` is asked for one case at a time. With remote machines it also gets the cases that wait after it, and sends the
next 60 that no record holds. The remote machine runs the capture runner once for each, so every case has a run folder and a
step record as here. Setting up a machine takes some minutes: 60 cases take about half an hour, so that counts little, and a
lost run costs little. One round has one remote run at a time.

## Records

A capture's record is keyed by the environment that took it. A lookup tries this machine's environment, then the one remote
machines had last (`out/workflow/remote-environment.json`). An update of GitHub's Windows makes those records miss, as an
update of the PC does.

## The same copy

The copy is made by `placeOriginal` on both sides. The answer names the SHA-256 of the copy's executable, and the round
refuses runs of another one: discovery requires one candidate for all runs, and the numbers of the noted methods hold only for
it. The notes lie beside the staged app, so that folder comes along although the app does not.

## When it fails

No answer twice: the desktop here does the work, and remote machines are asked again after an hour. Another copy: they are not
asked again until the program starts anew.
