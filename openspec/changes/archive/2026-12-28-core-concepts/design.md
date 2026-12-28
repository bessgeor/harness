# Design

## A word, not a list of files

The test takes the formats' own spellings out of a line, such as `"career"` or `characters.json`, and the characters of a
text, such as "at most 100 characters". What is left over may not hold the words. Whole files left out would hide new
prose in them.

## The capture tool stays

Its sources decide the fingerprint of every stored capture. Renaming classes there would take 641 cases again for nothing.
