# Design

- **One file per goal, in the harness's own records.** `person-request.json` holds what the person has to see and, once
  they spoke, their answer. No agent works in that folder. It is state of the run, not a record in the repository.
- **An answer belongs to what was shown.** The request names its content by a hash. If the goal, the intent or the
  decisions are others when the build looks again, the old answer is gone and the person is asked anew. An answer to an
  outdated request is refused. Line ends don't count.
- **The person may say no.** Then the goal waits with their words, until its intent or decisions changed.
- **No summary in the request.** It holds the texts. The thread that shows them writes the summary, as in a talk about a
  design.
