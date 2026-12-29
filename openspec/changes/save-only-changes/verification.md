# Verification

Measured with the workflow's own graph, steps that do nothing and 2 KB per planned case:

| Cases | Older version | This version |
| ---: | ---: | ---: |
| 20 | 7.5 MB | 0.8 MB |
| 40 | 27 MB | 1.7 MB |
| 80 | 104 MB | 3.3 MB |
| 735 | not run | 30 MB |

- `saved-steps.test.ts` runs on both versions. On the older one the size test fails (the second doubling adds 3.92 times
  what the first added; the limit is 2.3), and so do the tests of the stored tasks and of the order in the saver.
- A round of 735 cases was killed (SIGKILL) in case 700 and resumed in a new process: 35 captures and 36 compares ran, and
  triage got all 735. The one compare that ran beside the killed capture was repeated, as before.
- A round of 200 cases that the older version ran was killed in case 120 and resumed by this one: 80 captures ran, and
  triage got all 200.
- The tests hold the same for a round stopped in a capture and in a compare, by this and by the older way to store it.
- Who reads the file: the resume, the loop's look at a thread's progress, the lookup of a thread's ID and the dashboard.
  Retros, evals, costs and self-repairs read `store.sqlite` and the threads' files, which do not change.
