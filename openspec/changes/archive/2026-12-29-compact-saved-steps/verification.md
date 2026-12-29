# Verification

- `compact-steps.test.ts` compacts a file with three threads: a finished one, one this version stopped and one stored the
  older way. Both stopped threads then resume and repeat no step, and the finished one still has its end. The old file is the same,
  byte for byte.
- Without `--write` the file does not change. With another connection open the command refuses and changes nothing.
- A file of 356 MB, left by the older version when it was killed in case 120 of 200, became 2.5 MB. The resume ran the 80
  captures that were left.
- Not tried yet: the real file of 143 GB.
