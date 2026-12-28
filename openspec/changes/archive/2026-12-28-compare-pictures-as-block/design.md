# Design

## Our own comparison stays

A trial on 30 pairs of pictures (December 27) weighed pixelmatch, odiff, looks-same, BlazeDiff and Verify. At their
strictest they find what ours finds, at their defaults each misses two or three. None cuts out the changed area, groups
repeats or reads text.

## A block gets a run, not two pictures

The block's input is a folder with pictures, `results.json` and `coverage.json`, both of them contracts of the harness.
Whoever takes pictures of any kind can write them. Handing over single pairs would have moved the grouping over a run
and the account of pictures that nobody took into the core, a second copy of what the tool does and proves.

What still ties the format to one kind of app are the fields `characterFile` and `mode` of its rows. They leave with the
next change of the capture tool, as every such change has all cases captured again.

## The first gate stays in the capture tool

`Parity.Capture` counts the differing pixels as it captures, by the same code as the comparer. Moving that would change
the capture tool and have every case captured again, for the same numbers.

## Still a Windows program

`Parity.Compare` reads pictures with a library that only Windows has. The pictures can come from anywhere, but the
harness has to run on Windows, or the project lists a block of its own.
