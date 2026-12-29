# Design

- **The loop asks, the supervisor acts, as before.** The loop's process ends only between two threads, and a new one loads
  the program. Each thread's end hands over at most once, so a program that cannot be taken in never keeps the loop from
  its next thread.
- **A second look after the work, not a check during it.** An ability is written, tried and counted with the program it was
  begun on; changing that under it would waste it.
- **An ability beside the threads still holds a newer program back.** It is recorded as `running`; one whose process was
  killed is, too, so the supervisor also says whether anything runs beside the threads at all.
