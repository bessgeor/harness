# Design

## One switch of the SDK

Two things carry the commit: the informational version, and the source link in the symbols, whose checksum is in the
library. `EnableSourceControlManagerQueries=false` turns off what both ask. Leaving the commit out of the version alone
was tried and still gives different files.

## In the harness's build, not in the app's project

What the app's own builds say of themselves is the app's matter.
