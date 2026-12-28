# Design

- **Two places need to know.** After a thread, the loop decides from the thread's outcome (`needsPerson`), which also
  works with `--goal`. Before a thread, `--goals` reads the goal's records: an open question, or a request that nobody
  agreed to and that still shows what lies there now.
- **A changed goal is looked at again.** When the goal's file, its intent or its decisions changed after the request, the
  goal is ready, since only the engine can ask anew.
- **The loop may end.** Without other work it ends as it does for a met goal, and says which goal needs a person. The one
  who passes the answer on starts it again. A loop that idles for an answer would hold the machine for nothing.
- **Not beside the loop.** A goal's own folder has its own output, so its questions would not be listed where a person is
  asked, and its loop would never be taken up after an answer. Parallel loops are a milestone of their own, which has to
  solve both. Until then the goal keeps its files from the goals after it only while it can be worked on.
- **Not here:** a person who wants the goal changed is still only heard. Their words go into the decisions with the next
  change.
