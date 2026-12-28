# Design

## All or none

Separate optional values would let a project with an original forget its hash or its save proof and lose a check without
a word. So one of them declares the original, and then all are needed; the message names each that is missing.

## One place that asks

`originalApp()` in `workflow/src/adapter.ts` gives the adapter with these values or ends as a setup error. Constants that
were read from them while the modules loaded became functions. `adapter` alone no longer has the values as given, so the
type check finds every use.

## What a goal's prompts and audit say

The line on the class library is in the develop prompt only where there is one. The audit lists long files of the
class library for the library's check, and of the goal's areas for the measure of any other block.

## Left for the next change

A thread still builds, captures and tests the way of a Windows app, so a goal can't run in such a project yet.
