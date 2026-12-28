# Design

## From the first phase, passing over what is done

The engine's own state says which phases are over. Starting at the first one and passing over those needs no memory of
where the last thread stopped, so it also frees goals that got stuck before this change.

## The loop's limit, not a new one

The loop ends after three fruitless threads in a row. A second counter in the engine would have to be cleared by hand
after a fix.

## Told why

The reason names its phase, and only that phase's first job gets it. Without it the job would make the same mistake.
