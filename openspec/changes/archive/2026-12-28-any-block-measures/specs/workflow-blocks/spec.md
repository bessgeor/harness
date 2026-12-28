## ADDED Requirements

### Requirement: Any block can measure a goal
A goal that changes the source SHALL be able to name in `measure.tool` any block that the project or its packs list for `measure`, with `use`, what one use is, and `values` for the block. The block SHALL get the goal's `measure`, the built app's folder, and as its work folder a checkout of exactly the commit that is measured, and SHALL answer with every use that is left and where it lies. The harness SHALL refuse the goal before a thread starts when no such block is listed or when one of the goal's areas reaches the project's blocks. The goal SHALL count as reached only without a use, a step SHALL leave fewer uses unless its plan calls it preparatory and never more, and a met goal SHALL be broken by any use. An answer that passes with uses, fails with none, or passes without a report SHALL be a setup error. The agents SHALL be told what a use is in the goal's own words.

#### Scenario: A project that is no .NET app
- **WHEN** a goal names a block of the project that counts words in its source
- **THEN** the goal is measured by it before the first step and after each

#### Scenario: More uses than before
- **WHEN** a step leaves more uses, preparatory or not
- **THEN** it goes back to its developer with both numbers

#### Scenario: An unknown measure
- **WHEN** a goal names a measure that no list has
- **THEN** no thread starts on it
