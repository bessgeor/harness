# Good research is not lost over the form of its files

Origin: explicit

## Why

The first real goal that had to look outside the project ended with "research was refused 3 times". Its four files had
their questions with the tag that only the intent uses, as our prompt showed them. GSD Path's check names one fault at a
time, so each of the three tries repaired one file, and a model wrote again what a program knows.

## What Changes

- The harness itself writes which questions a file answers, and takes the tag off them.
- The prompt shows the questions without the tag, and says what the check wants of the form.
- All files at fault go back in the same try.

## Impact

- Prompts `intent-v5`. Research files of an interrupted goal are put in form, too, before any job runs again.
