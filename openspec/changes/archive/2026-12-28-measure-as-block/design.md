# Design

## Our own tool stays

Three existing tools were weighed (December 28). `ArchUnitNET` 0.13.5 (Apache 2.0) and `NetArchTest.eNhancedEdition`
1.4.5 (MIT) ran over the 30 models of the tool's own tests, 28 of which use XML openly or hidden:

| Tool | Found of 28 | What is missing |
|---|---|---|
| `Parity.ModelClosure` | 28 | |
| `ArchUnitNET`, with a walk of our own over its graph | 11 | text, reflection, untyped values, code behind an interface |
| `NetArchTest.eNhancedEdition` | 6 | the same, and every use through another type |

Neither finds what the goal is about, uses that are hidden and not removed. NDepend is commercial and was not tried.

## A script between the contract and the tool

The tool keeps its command line, and a script of the pack translates. So the numbers can only be the same, and no JSON
Schema is needed: one in `contracts/` would generate C# for the capture runner and have every case taken again.

## The pack is found without being named

Chummer's list names no pack. Had it to, both repositories would have to change at the same moment.
