import type { PlannedCase } from "../cases/case-plan.js";
import { SetupError } from "../host/setup-error.js";
import type { StepOutcome } from "./step-outcome.js";

/** How a thread's cases are captured here and on remote machines. */
export type Hands = {
  /** Whether a case needs no capture, since a record of it can be reused. */
  readonly isKnown: (item: PlannedCase) => Promise<boolean>;
  /** Captures a case on this machine. */
  readonly here: (item: PlannedCase, signal: AbortSignal) => Promise<StepOutcome>;
  /**
   * Captures cases on one remote machine, in their order; null when none can. `giveBack` returns the
   * place of a batch beyond the first.
   */
  readonly there: (
    items: readonly PlannedCase[],
    signal: AbortSignal,
    giveBack: (() => void) | null,
  ) => Promise<readonly StepOutcome[] | null>;
};

export type SideBySideDependencies = {
  /** How many batches may be on remote machines at once. */
  readonly batches: number;
  /** Whether a command would get a desktop of this machine now. */
  readonly isFree: (signal?: AbortSignal) => Promise<boolean>;
  /** Whether the loop is paused, so that nothing starts. */
  readonly isPaused: () => boolean;
  /** Takes a place for a further batch and returns its release, or null when none is free. */
  readonly furtherPlace: () => (() => void) | null;
  /** Waits, or rejects once the signal aborts. */
  readonly delay: (milliseconds: number, signal: AbortSignal | undefined) => Promise<void>;
  readonly log: (line: string) => void;
};

/** The most cases of a batch: enough that a machine's set-up counts little, and a lost one costs half an hour. */
export const remoteBatch = 60;
/** The fewest, unless no more are left: the set-up takes as long as a few cases. */
const smallBatch = 10;
/** How often a waiting call looks for a free desktop, a free place and the end of a pause. */
const lookMilliseconds = 15_000;

/**
 * Captures the cases of a covering thread in several pieces at once: batches on remote machines, and
 * single cases here while the desktop is free. The graph asks for the cases in their order; what
 * comes back early waits here for its turn. Work here is done within the call that waits, since a
 * loop gives a desktop only to a running task.
 */
export class SideBySide {
  private thread: string | null = null;
  private hands: Hands | null = null;
  /** The cases handed to this class before, whatever became of them. */
  private readonly seen = new Set<string>();
  /** The cases nobody has taken yet, in the plan's order. */
  private left: PlannedCase[] = [];
  /** The names of the cases being captured. */
  private readonly busy = new Set<string>();
  private readonly outcomes = new Map<string, StepOutcome>();
  /** What is being captured, here and there; none of them rejects. */
  private readonly pieces = new Set<Promise<void>>();
  private batches = 0;
  /** Whether no remote machine could take the last batch, until the next look. */
  private isRefused = false;
  /** The calls that wait for an outcome. */
  private calls = 0;
  private failure: { readonly error: unknown } | null = null;
  private stopper = new AbortController();
  /** The cases are looked through once at a time. */
  private adding: Promise<void> = Promise.resolve();

  constructor(private readonly dependencies: SideBySideDependencies) {}

  /** The outcome of a case that was captured before the graph asked for it. */
  finished(thread: string, item: PlannedCase): StepOutcome | null {
    if (thread !== this.thread) return null;
    const outcome = this.outcomes.get(item.name) ?? null;
    this.outcomes.delete(item.name);
    return outcome;
  }

  /** Whether a case is being captured, so that its outcome is still to come though its record may be there. */
  isUnderWay(thread: string, item: PlannedCase): boolean {
    return thread === this.thread && this.busy.has(item.name);
  }

  /**
   * The outcome of a case, once it is there; other cases are captured meanwhile. Null when no remote
   * machine takes work and the desktop here is taken: then the caller waits for the desktop.
   */
  async outcome(
    thread: string,
    hands: Hands,
    item: PlannedCase,
    waiting: readonly PlannedCase[],
    signal?: AbortSignal,
  ): Promise<StepOutcome | null> {
    const stop = () => this.stopper.abort();
    this.calls++;
    signal?.addEventListener("abort", stop, { once: true });
    try {
      await this.add(thread, hands, item, waiting);
      // A new thread starts afresh, so an earlier abort is told again.
      if (signal?.aborted === true) stop();
      return await this.wait(item);
    } catch (error) {
      this.failure ??= { error };
      await this.settle();
      throw error;
    } finally {
      this.calls--;
      if (this.calls === 0 && this.failure !== null) this.forget();
      signal?.removeEventListener("abort", stop);
    }
  }

  /** Cancels what is under way, once a thread ended however it did. */
  async stop(): Promise<void> {
    this.stopper.abort();
    await Promise.all(this.pieces);
    this.forget();
  }

  private forget(): void {
    this.thread = null;
    this.hands = null;
    this.left = [];
    this.failure = null;
    this.isRefused = false;
    for (const held of [this.seen, this.outcomes]) held.clear();
    this.stopper = new AbortController();
  }

  /** Lets what is under way end, since its records count, after an error that stops the thread. */
  private async settle(): Promise<void> {
    this.left = [];
    if (this.pieces.size > 0 && !this.stopper.signal.aborted)
      this.dependencies.log("The thread stops when the captures under way have ended.");
    await Promise.all(this.pieces);
  }

  private add(
    thread: string,
    hands: Hands,
    item: PlannedCase,
    waiting: readonly PlannedCase[],
  ): Promise<void> {
    const work = async () => {
      if (this.thread !== thread) {
        await this.stop();
        this.thread = thread;
      }
      this.hands = hands;
      for (const other of [item, ...waiting]) {
        if (this.seen.has(other.name) || this.stopper.signal.aborted) continue;
        this.seen.add(other.name);
        if (other === item || !(await hands.isKnown(other))) this.left.push(other);
      }
    };
    const added = this.adding.then(work);
    this.adding = added.catch(() => undefined);
    return added;
  }

  private async wait(item: PlannedCase): Promise<StepOutcome | null> {
    this.isRefused = false;
    for (;;) {
      const { signal } = this.stopper;
      if (signal.aborted) throw new SetupError(`capture ${item.name}: the run was stopped.`);
      if (this.failure !== null) throw this.failure.error;
      const outcome = this.finished(this.thread!, item);
      if (outcome !== null) return outcome;
      if (!this.busy.has(item.name) && !this.isLeft(item)) this.left.unshift(item);

      if (!this.dependencies.isPaused()) {
        const isFree = this.left.length > 0 && (await this.dependencies.isFree(signal));
        const own = isFree ? this.left.shift() : undefined;
        this.startBatches();
        if (own !== undefined) {
          await this.piece([own], async (hands) => [await hands.here(own, signal)]);
          continue;
        }
        if (this.pieces.size === 0 && this.isLeft(item)) {
          this.left = this.left.filter(({ name }) => name !== item.name);
          return null;
        }
      }
      await this.look();
    }
  }

  /** Whether nobody took a case yet; the graph's checkpoints make a new object of it. */
  private isLeft(item: PlannedCase): boolean {
    return this.left.some(({ name }) => name === item.name);
  }

  /** Waits until a piece ended, or for the next look. */
  private async look(): Promise<void> {
    const timer = new AbortController();
    const pause = this.dependencies
      .delay(lookMilliseconds, AbortSignal.any([timer.signal, this.stopper.signal]))
      .then(() => {
        this.isRefused = false;
      })
      .catch(() => undefined);
    await Promise.race([pause, ...this.pieces]);
    timer.abort();
  }

  /** Has remote machines take cases, as long as there are cases and places. */
  private startBatches(): void {
    const { batches, isPaused, furtherPlace } = this.dependencies;
    while (this.batches < batches && !this.isRefused && !isPaused()) {
      const share = Math.ceil(this.left.length / (batches + 1));
      const size = Math.min(remoteBatch, Math.max(smallBatch, share));
      // A run takes one choice of captures for all its cases.
      const items = this.left.filter((item) => item.captureFilter === null).slice(0, size);
      if (items.length === 0) return;
      const giveBack = this.batches === 0 ? null : furtherPlace();
      if (this.batches > 0 && giveBack === null) return;
      this.left = this.left.filter((item) => !items.includes(item));
      this.batches++;
      const { signal } = this.stopper;
      void this.piece(items, (hands) =>
        hands.there(items, signal, giveBack).finally(() => {
          this.batches--;
        }),
      );
    }
  }

  /** Captures cases and keeps their outcomes, or puts the cases back when nobody could take them. */
  private piece(
    items: readonly PlannedCase[],
    work: (hands: Hands) => Promise<readonly StepOutcome[] | null>,
  ): Promise<void> {
    for (const { name } of items) this.busy.add(name);
    const run = async () => {
      try {
        const outcomes = await work(this.hands!);
        for (const { name } of items) this.busy.delete(name);
        for (const outcome of outcomes ?? []) this.outcomes.set(outcome.case, outcome);
        if (outcomes !== null) return;
        this.isRefused = true;
        this.left.unshift(...items);
      } catch (error) {
        for (const { name } of items) this.busy.delete(name);
        this.failure ??= { error };
      }
    };
    const piece = run().then(() => {
      this.pieces.delete(piece);
      this.next();
    });
    this.pieces.add(piece);
    return piece;
  }

  /** A machine that is done gets its next batch, also while the graph only collects outcomes. */
  private next(): void {
    if (this.failure !== null || this.stopper.signal.aborted || this.left.length === 0) return;
    try {
      this.startBatches();
    } catch (error) {
      this.failure ??= { error };
    }
  }
}
