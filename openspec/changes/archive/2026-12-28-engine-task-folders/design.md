# Design

GSD Path keeps the worktrees apart itself: below the folder it is given it makes one for the repository, and in that one
for the project folder of the slice. A folder of our own for each thread would only make the paths longer, and Windows
allows 260 characters.

The tests of a whole goal now keep their records inside the repository, as a real project does.
