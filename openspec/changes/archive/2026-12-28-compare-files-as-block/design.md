# Design

## Our own rules stay

A released app gives new IDs at every save, so a comparison has to forget the IDs and still see when a reference points
to another one. Weighed on December 28:

- `git diff --no-index`, also with `-I` for lines with IDs, reports every one of 40 equal pairs of the trial as
  different: the files are UTF-16 or have new IDs.
- `Verify` numbers IDs as we do. It is a .NET test library and not a program over two files, and its releases from 33
  on need a sponsorship or a declared exemption.
- XML comparers such as `xmldiff` take a new ID for a change, and would tie the block to XML.

The rules are 12 lines without a dependency, so there is nothing to gain from replacing them.

## Missing files stay in the core

The core knows which files should be there. It hands over only pairs whose two files exist, so a block never has to say
what a missing file means, and cannot pass one by overlooking it.

## An answer that contradicts itself

A block that passes and names a file that differs, fails without one, or names a file that nobody asked about is a
setup error. Nothing is taken for "the same" because a block was unclear.
