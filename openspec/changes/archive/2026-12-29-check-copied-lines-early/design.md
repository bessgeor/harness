# Design

- The script of CI runs in the change's source tree, where no change can reach `ci/`, on the app's code in the project's
  folder. One rule, in one place.
- It runs beside the compiler, which runs nothing of the change either, so a round learns of both at once.
- Only lines in files that the change touches count. The project's folder can hold a newer app than the last CI run saw, and
  its lines in old files are not this change's fault.
- A run that ends without such a line, or fails for another reason, says nothing. CI looks again.
