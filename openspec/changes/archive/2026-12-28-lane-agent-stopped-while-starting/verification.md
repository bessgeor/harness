# Verification

- The new test fails with the old code, and its process hangs like the job of CI did; with the change it passes, and so
  do the other 15 tests of the file.
- The test that hung in CI is not named in its log. Its file is the only one that began and did not end, and a start
  that takes longer than the test waits hangs in the same way here.
