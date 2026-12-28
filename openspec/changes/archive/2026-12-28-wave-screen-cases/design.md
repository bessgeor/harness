# Design

## What was tried on Chummer's own history

The methods that each of the 641 cases runs are known (the measurement of the coverage goal). The last 32 commits that
changed the app's source were put through three ways to choose:

| Way | Result |
| --- | --- |
| Every case that runs a changed method, by comparing the files member by member | all 641 cases for nearly every commit: a class such as the character is used by every case that opens one |
| Few cases that cover the methods of the changed files' types | 1 to 230 cases for 16 commits, all for 16: many files declare interfaces or types newer than the runs |
| The same, where a type without a listed method counts by the files that name it | 1 to 230 cases for 23 commits, under 60 for 17 of them, all for 9 |

The third way is used. It needs no parser of members, and is wider than the change: a changed field or a new method shows
in the other methods of its type. For all methods of the app 289 cases would be needed; the first 20 run 73 % of them.

## Why early waves may do less

The last wave compares the whole change with the original in every case, on the very tree that is accepted. So an early
wave is there to find a difference soon, while its tasks are fresh, not to prove anything. It keeps no proof of all
checks.

## When every case is needed

An empty choice would prove nothing. A changed file that is not C# (a project file, a resource), one that cannot be
read, one that no listed method has to do with, and methods that no case runs all lead to every case, and the log
says why. A change of tests alone leaves the app as it is, and takes the one case that runs most of the app.

## Existing tools

- Test selection in .NET (Microsoft's Test Impact Analysis, `dotnet-affected`) picks tests or projects of a build, not
  the cases of an app that runs in a window; the numbers of methods per case are ours already.
- The choice is a function of the changed files, the runs and the cases (`coveringCases`), so another loop can ask it.
