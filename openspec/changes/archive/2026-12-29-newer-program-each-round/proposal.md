# A newer program is taken in before every next thread

Origin: explicit

## Why

On December 29 the loop began its third thread with an old program, though CI had passed on a newer one ten minutes
before. Between two threads it asked for a newer program once, before it began an ability. It worked on that for 45
minutes, gave up, and went on without asking again. It also asked only when an ability was due: with the limits used up,
or nothing out of reach, a merged change of ours waited for whatever thread came after the next ability.

## What Changes

- Before each next thread the loop also hands over to its supervisor when the default branch holds a newer program that CI
  passed on.
- After work on an ability that held up the next thread, the supervisor looks for a newer program once more.
- A newer program is taken in whether or not an ability is due, but not under an ability that is worked on beside the
  threads.
- The log says why a newer program was not taken in, also when the checkout is the reason.

## Impact

- A program runs only once CI's `gate` passed on it, as before.
- A merged change of the capture tool now takes effect at the next thread, which takes every capture again. Its merge has
  to be timed, as before.
