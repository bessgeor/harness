# Design

## The same job names the harm

It has just read the code and knows what the guard is about. A second job would have to learn that anew. That the same
model names the guard and its harm is no weakness here: the program, not the model, says whether the guard failed.

## One copy for each guard

One copy with all changes would need one build, but then a guard could fail from another one's harm, and one change that
does not build would hide the rest.

## What a harm may touch

Only the folders of the goal, since steps can change nothing else, and no test project: a changed test always fails.
Each edit replaces a text that is in its file exactly once, so it is clear what was tried. Line ends are the file's.

## What a trial does not show

It shows that the guard notices this harm, not every harm of its area. The person sees which one was tried and can ask
for another.
