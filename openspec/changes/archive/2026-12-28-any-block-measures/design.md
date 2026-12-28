# Design

## Two shapes, not one

Turning the library's report into the general one would lose the target framework and the types behind interfaces, which
the goal's prompts and its judgment use, and would change what Chummer's agents read. So both shapes stand side by side,
and `isModelMeasure` is the one place that tells them apart.

## Which source is measured

The folder that a thread starts from holds only part of the repository, and a step's folder all of it. A block that
counts in the source would have found "more" after the first step that changed nothing. So it always gets a checkout of
exactly the commit that is measured, which is removed afterwards.

## What stays strict

- The block must be found, and for the right place, before a thread starts or a person is asked to approve.
- A goal whose steps can change the project's blocks cannot be measured by one.
- An answer that passes with uses left, or fails without one, is a setup error. So is one that passes without a report.
- A step still has to leave fewer uses, unless its plan calls it preparatory.
