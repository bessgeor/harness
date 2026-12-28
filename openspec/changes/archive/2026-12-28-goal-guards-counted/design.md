# Design

## Counted by blocks that measure

A block for `measure` already reads the built app and answers with data. A guard names one, hands it `measure` as the
goal's own measure does, and says where its number lies in the answer. Of a list the length counts, so a tool that lists
what it finds needs no second output. Whether the block calls its answer `passed` or `failed` does not matter: only the
number does.

## The first number is the limit

The start is counted by the program, never written into the goal's file, where a person or a model could guess it. It is
kept in the harness's store by what is counted, not by the guard's words, so a new wording keeps it and another way to
count starts anew. It is taken once: were it taken by each thread, a loss that got in between two threads would become
the new start. A thread that finds a number worse before its first step ends with that reason.

There is no tolerance. Numbers that vary by chance, such as times, need several samples and come in a change of their
own; until then a guard over such a number would refuse good work, so it should not be named.

## Tests as guards

A test that a guard names is kept like one that an accepted step named: it has to run and pass wherever all tests run,
and a reviewer sees when its text changes. One for every task also runs with a task that otherwise runs only its own.
None can wait for the goal's end, since all tests ran on that source before.

## Checked after the tests, before anyone reads

Counting needs the build. Harm found by a task's guard costs no review, and that of a round opens no window.

## At the end all numbers again

Steps are merged with work of others in between. So before the audit every number is counted on the accepted source, and
harm goes to the planner of the next step as an audit's findings do.
