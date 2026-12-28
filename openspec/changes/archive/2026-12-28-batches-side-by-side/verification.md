# Verification

- `workflow/tests/side-by-side.test.ts`: three batches run at once beside this machine and each of 300 cases is taken once; the last
  cases are shared; a further batch leaves the last place; nothing starts in a paused loop; a batch without an answer gives its cases
  back; an error lets the others end; a stop cancels them and returns their places.
- `workflow/tests/steps.test.ts`: the capture step with two batches and this machine writes a record of each case, which a later
  thread reuses. Changed inputs stop the thread, and a thread that repairs stays in its one place.
- `workflow/tests/remote-desktop.test.ts`: two requests of one process are on their way at once, with real git and a scripted GitHub.
- On GitHub: requests of several processes ran at the same time on Dec 28 (runs 52404535239, 52404842443 and 52405291262), each on
  its own machine. A round with several batches has not run there yet: that needs the setting on the PC, which George decides on.

## Hours for a full pass of 696 cases

A case takes 29 s on a remote machine that has the original's stored pictures (60 cases in 29 to 32 minutes, runs 52332050023 and
52338327295) and 59 s without them (10 cases, 20:28 to 20:38 UTC). One batch at a time: 5.8 or 11.6 hours. Computed for four machines
and the PC beside them: 1.5 or 2.5 hours; for three machines without the PC: 2.1 or 4 hours.
