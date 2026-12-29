import { deepStrictEqual, equal, ok, rejects } from "node:assert/strict";
import { test } from "node:test";
import type { PlannedCase } from "../src/cases/case-plan.js";
import { delay } from "../src/host/desktop-lane.js";
import { SideBySide, type Hands } from "../src/steps/side-by-side.js";
import type { StepOutcome } from "../src/steps/step-outcome.js";

const outcomeOf = (name: string, runFolder: string): StepOutcome => ({
  case: name,
  status: 0,
  runFolder,
  key: name,
  reusedFrom: null,
});

/** A thread's cases on machines that take a moment; a person may use the desktop here. */
function round(count: number, batches: number, places = 9) {
  const items = Array.from({ length: count }, (_, index) => {
    return { name: `c${index}`, captureFilter: null } as PlannedCase;
  });
  const sizes: number[] = [];
  const here: string[] = [];
  const state = { free: false, paused: false, held: 0, busy: 0, most: 0, aborted: 0 };
  const script = {
    /** What a batch does before it ends, by its number from 1. */
    batch: async (_n: number, signal: AbortSignal): Promise<boolean> => {
      await delay(20, signal);
      return true;
    },
    here: async (_name: string): Promise<void> => delay(2, undefined),
    isKnown: (_name: string): boolean => false,
  };
  const hands: Hands = {
    isKnown: async (item) => script.isKnown(item.name),
    here: async (item) => {
      here.push(item.name);
      await script.here(item.name);
      return outcomeOf(item.name, "here");
    },
    there: async (taken, signal, giveBack) => {
      const n = sizes.push(taken.length);
      state.most = Math.max(state.most, ++state.busy);
      signal.addEventListener("abort", () => state.aborted++);
      try {
        if (!(await script.batch(n, signal))) return null;
        return taken.map(({ name }) => outcomeOf(name, `batch ${n}`));
      } finally {
        state.busy--;
        giveBack?.();
      }
    },
  };
  const work = new SideBySide({
    batches,
    isFree: async () => state.free,
    isPaused: () => state.paused,
    furtherPlace: () => {
      if (state.held >= places) return null;
      state.held++;
      return () => void state.held--;
    },
    delay: (_milliseconds, signal) => delay(5, signal),
    log: () => undefined,
  });
  /** Asks as the graph does: one case after the other, each from a checkpoint. */
  const ask = (index: number, signal?: AbortSignal) => {
    const [item, ...waiting] = structuredClone(items.slice(index));
    const early = work.finished("t", item!);
    if (early !== null) return Promise.resolve(early);
    return work.outcome("t", hands, item!, waiting, signal);
  };
  const all = async () => {
    const outcomes: (StepOutcome | null)[] = [];
    for (const index of items.keys()) outcomes.push(await ask(index));
    return outcomes;
  };
  return { items, sizes, here, state, script, work, ask, all };
}

test("batches run beside each other and beside this machine, and each case is taken once", async () => {
  const run = round(300, 3);
  run.state.free = true;
  const outcomes = await run.all();
  deepStrictEqual(
    outcomes.map((outcome) => outcome?.case),
    run.items.map(({ name }) => name),
  );
  const remote = run.sizes.reduce((sum, size) => sum + size, 0);
  equal(remote + run.here.length, 300);
  equal(new Set(run.here).size, run.here.length);
  deepStrictEqual([run.sizes.slice(0, 2), run.state.most, run.state.held], [[60, 60], 3, 0]);
  ok(run.here.length > 3);
});

test("the last cases are shared, and cases with a record or a choice of captures go in no batch", async () => {
  const run = round(42, 3);
  run.script.isKnown = (name) => name === "c1";
  run.items[2] = { ...run.items[2]!, captureFilter: ["common"] };
  equal((await run.ask(0))?.runFolder, "batch 1");
  deepStrictEqual(run.sizes.slice(0, 3), [11, 10, 10]);
  // Nobody takes this one while the desktop is taken, so it waits for the desktop as ever.
  while (run.state.busy > 0) await delay(5, undefined);
  equal(await run.ask(2), null);
});

test("a further batch leaves the last place to others", async () => {
  const run = round(300, 4, 1);
  await run.all();
  deepStrictEqual([run.state.most, run.state.held], [2, 0]);
});

test("nothing starts while the loop is paused", async () => {
  const run = round(30, 2);
  run.state.paused = true;
  run.state.free = true;
  const asked = run.ask(0);
  await delay(30, undefined);
  deepStrictEqual([run.sizes, run.here], [[], []]);
  run.state.paused = false;
  equal((await asked)?.runFolder, "here");
});

test("a batch without an answer gives its cases back", async () => {
  const run = round(60, 2);
  // The second one outlasts the first until its cases are taken again, however slow the clock is.
  run.script.batch = async (n, signal) => {
    do await delay(5, signal);
    while (n === 2 && run.sizes.length < 3);
    return n !== 1;
  };
  const outcomes = await run.all();
  equal(outcomes.includes(null), false);
  equal(run.sizes.reduce((sum, size) => sum + size, 0), 60 + run.sizes[0]!);

  const silent = round(3, 2);
  silent.script.batch = async () => false;
  deepStrictEqual(await silent.all(), [null, null, null]);
});

test("an error lets the batches under way end, stops every call, and a resumed thread goes on", async () => {
  const run = round(200, 3);
  let ended = 0;
  run.script.batch = async (n, signal) => {
    await delay(n === 1 ? 5 : 30, signal);
    if (n === 1) throw new Error("no such app");
    ended++;
    return true;
  };
  const calls = [run.ask(0), run.ask(1)];
  await Promise.all(calls.map((call) => rejects(call, /no such app/)));
  deepStrictEqual([ended, run.state.aborted, run.sizes.length], [2, 0, 3]);
  run.script.batch = async () => true;
  equal((await run.ask(0))?.case, "c0");
});

test("a stopped run cancels its batches, and so does the end of a thread", async () => {
  const run = round(200, 3);
  const stopper = new AbortController();
  const asked = run.ask(0, stopper.signal);
  while (run.state.busy < 3) await delay(1, undefined);
  stopper.abort();
  await rejects(asked, /stopped/);
  deepStrictEqual([run.state.aborted, run.state.busy, run.state.held], [3, 0, 0]);
  await rejects(run.ask(0, stopper.signal), /stopped/);
  equal(run.sizes.length, 3);

  const left = round(200, 3);
  left.script.batch = async (n, signal) => {
    await delay(n === 1 ? 5 : 60_000, signal);
    return true;
  };
  await left.ask(0);
  await left.work.stop();
  deepStrictEqual([left.state.busy, left.state.held], [0, 0]);
});
