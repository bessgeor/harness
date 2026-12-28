# Design

A project has one block for each of these places, for all its work: a repair and a goal's step are judged with the same
ones. So a goal does not pick a block. Its file says which ones it was approved with, and the harness refuses to go on with
others. Picking one per goal would let two goals judge the same picture differently, and no goal needs it.

The places of a goal that changes the source (`build-task` to `finish`) stay out: a coverage goal has no such step.
