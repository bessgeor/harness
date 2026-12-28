# Design

- **Changing in place.** There is no way back to an earlier phase (George's decision). The goal's folder stays where it
  is, after Decide, and one job changes the two files that the person saw.
- **One wish, one piece of work.** Each wish has its own checkpoints, named after the request it answers and the words. A
  stopped thread goes on with it, a finished one is not done again, and the next wish starts anew.
- **A change has to change something.** A job that leaves both files as they were is sent back, up to three tries like
  every other result.
- **The engine's check.** GSD Path checks decisions only while they are being made. The harness gives it a copy of the
  records whose state says so, and leaves the real state alone.
- **When it fails**, both files are put back to what the person saw, and the request opens again with what they wanted and
  why it was not done. That is an answer to them, not a silent stop.
- **The goal's own sentences** are the measure of done, so no job may change them on a person's word passed on through the
  harness. The job says which sentence it is, and the person changes the goal's file.
- **Who works.** It is the job that decides (Opus), with GSD Path's instructions for deciding, and without the web.
