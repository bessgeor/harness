# Verification

Chummer's class library, built with .NET's SDK on Linux in the same folder at the commits 905d59b4 and 24f4468e, whose
code is the same:

- As before: the library and its symbols differ, and the library holds the commit as text.
- With the commit left out of the version only: both still differ.
- With this switch: both files are the same, byte for byte.

## Not verified

- The app's executable, which only Windows builds. Its project makes no version attributes of its own; the next goal's
  restart shows whether its captures are used again.
