# Design

- **In the capture step, not in the graph.** The graph asks for the cases in their order, one per desktop lane, and checkpoints each.
  The capture step hands out the cases further on and keeps what comes back until the graph asks for it. Each case's record is
  written when its run is there, so a stopped thread loses no finished case and an older thread can go on with this version.
- **This machine works inside the waiting call.** A loop refuses a desktop lane that is taken outside a running task. So the call
  that waits for a batch captures other cases here meanwhile, instead of a worker of its own.
- **Order.** A free desktop here gets the next case first, then GitHub's batches are filled.
- **Places.** The first batch of a round waits for one of the `atOnce` places, as before. A further one takes one of the first
  `atOnce - 1` places and only when it is free at once, so that no case waits for a machine that another loop has, and one place is
  always left to others. With `atOnce: 5` a round can have four.
- **Size.** The cases left, divided by the batches and this machine, between 10 and 60. A machine's set-up takes two minutes.
- **Failures.** When a remote machine gives no answer, the cases go back to the others. A setup error lets the running batches end,
  since their records count, and then stops the thread. A stopped run cancels its batches.
- **Not chosen:** more captures per step of the graph, since each step waits for its slowest one.
