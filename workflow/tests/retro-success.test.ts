import { deepStrictEqual, equal, match } from "node:assert/strict";
import { test } from "node:test";
import { RetroDocumentSchema } from "../src/retro/retro-schemas.js";
import { guardErrors, measuredGuard, type Guard } from "../src/retro/guards.js";
import { measure, type Row } from "../src/retro/measure.js";
import {
  countedNow,
  measured,
  successErrors,
  successNow,
  successNowText,
  successText,
  type Counted,
  type Success,
} from "../src/retro/success.js";

const guard = (overrides: Partial<Guard> = {}): Guard => ({
  about: "fix",
  number: "mean",
  field: "jobs",
  test: null,
  value: null,
  better: "higher",
  why: "Tasks without jobs do nothing.",
  ...overrides,
});
type Shown = Success & { field: string };
const share = (overrides: Partial<Shown> = {}): Shown => ({
  counted: "Tasks with a rejected review",
  number: "share",
  field: "jobs.answer.verdict",
  test: "is",
  value: "reject",
  better: "lower",
  target: 20,
  why: "Rejected work is done again.",
  ...overrides,
});
const mean = (field: string, overrides: Partial<Shown> = {}): Shown =>
  share({ number: "mean", field, test: null, value: null, target: 1, ...overrides });

/** A task with a job for each verdict. */
const task = (costUsd: number | null, ...verdicts: string[]): Row => ({
  task: "t",
  costUsd,
  jobs: verdicts.map((verdict) => ({ minutes: 2, answer: { verdict } })),
});
const rows = [task(1, "reject", "approve"), task(null, "approve"), task(4, "rejected")];

test("a share counts rows with a passing entry, and a mean adds up a list", () => {
  equal(measure(rows, share()), 33.3);
  equal(measure(rows, share({ test: "contains" })), 66.7);
  equal(measure(rows, mean("jobs")), 1.3333);
  equal(measure(rows, mean("jobs.minutes")), 2.6667);
  // The row whose cost is not known is left out, and does not count as free.
  equal(measure(rows, mean("costUsd")), 2.5);
  equal(measure([], share()), null);
  equal(measure(rows, mean("jobs.answer.verdict")), null);
});

test("a measure that does not show the problem is refused", () => {
  const errors = (success: Success, shown: readonly Row[] = [rows[0]!]) =>
    successErrors(success, rows, shown).join("; ");
  equal(errors(share()), "");
  equal(errors(mean("jobs", { target: 0.5 })), "");
  // Cheaper is not solved, and words are no count.
  match(errors(mean("costUsd", { target: 0.5 })), /costUsd is effort, not the problem/);
  match(errors(mean("jobs.minutes", { target: 0.5 })), /is effort/);
  match(errors(share({ field: "jobs.answer.reason", test: "contains" })), /is free text/);
  match(errors(share({ target: 40 })), /target 40 is reached today, at 33.3/);
  match(errors(share(), [rows[1]!]), /misses the problem/);
  match(errors(share({ field: "jobs.answer.outcome" })), /no row has the field/);
  match(errors(share({ field: "task", value: "t" })), /never comes again/);
  match(errors(share({ target: 120 })), /from 0 to 100/);
  match(errors(share({ value: "" })), /needs a test and a value/);
  match(errors(share({ value: "x".repeat(61) })), /longer than 60/);
  match(errors(mean("jobs", { test: "is" })), /no test/);
  match(errors(mean("jobs.answer.verdict")), /holds no numbers/);
  match(errors(mean("left", { target: 0 }), [{ jobs: [] }]), /no row has the field left/);
});

const times = (count: number, row: Row): Row[] => Array.from({ length: count }, () => row);
const noneElse = (): Row[] => [];

test("a guard that would not show harm is refused", () => {
  const tables = new Map([["fix", rows]]);
  const errors = (...guards: Guard[]) => guardErrors(guards, "fix", share(), tables).join("; ");
  equal(errors(guard()), "");
  match(errors(guard({ about: "rank" })), /there is no table about rank/);
  match(errors(guard({ field: "cost" })), /about fix: no row has the field cost/);
  const { number, field, test: how, value } = share();
  match(errors(guard({ number, field, test: how, value })), /number of the success itself/);
  match(errors(guard(), guard({ why: "Again." })), /two of its guards are the same/);
  // Three rows that all pass say too little to call a later one worse.
  const always = guard({ number, field, test: "contains", value: "e", better: "lower" });
  match(errors(always), /it is 100 today, and no later value would be worse than chance/);
});

test("one guard at least is about other work, when there is some", () => {
  const tables = new Map([["fix", rows], ["discovery", rows]]);
  const errors = (...guards: Guard[]) => guardErrors(guards, "fix", share(), tables).join("; ");
  match(errors(guard()), /no guard is about other work, which is one of discovery/);
  const { number, field, test: how, value } = share();
  // The number of the success is no guard of its own work, but may be one of other work.
  const other = guard({ about: "discovery", number, field, test: how, value, better: "lower" });
  equal(guardErrors([guard(), other], "fix", share(), new Map([
    ["fix", rows],
    ["discovery", times(20, rows[1]!)],
  ])).join("; "), "");
});

test("the program works out how far a guard may move by chance", () => {
  const approved = guard({ number: "share", field: "ok", test: "is", value: "true" });
  const kept = (passing: number, count: number) => [
    ...times(passing, { ok: true }),
    ...times(count - passing, { ok: false }),
  ];
  const limits = [kept(9, 10), kept(18, 20), kept(36, 40)].map(
    (table) => measuredGuard(approved, new Map([["fix", table]])).limit,
  );
  deepStrictEqual(limits, [56.7, 68.3, 75.5]);
  // Every task had two jobs, so one with fewer is no chance.
  const steady = measuredGuard(guard(), new Map([["fix", times(8, rows[0]!)]]));
  deepStrictEqual([steady.today, steady.limit, steady.over], [2, 2, 8]);
  // One task does not show how much tasks differ.
  const jobs = guard({ better: "lower" });
  equal(measuredGuard(jobs, new Map([["fix", [rows[0]!]]])).limit, 6.3818);
});

test("a target reached with harm is not reached", () => {
  const found = measured(share(), times(5, rows[0]!));
  const guards = [
    measuredGuard(guard(), new Map([["fix", times(5, rows[0]!)]])),
    measuredGuard(guard({ about: "discovery" }), new Map([["discovery", times(6, rows[0]!)]])),
  ];
  const good = task(1, "approve", "approve");
  const now = (own: Row, others: Row[]) =>
    successNow(found, times(5, own), guards, (about) => (about === "fix" ? times(5, own) : others));
  deepStrictEqual(now(good, times(6, good)), { state: "reached", value: 0 });
  const waits = now(good, times(4, good));
  deepStrictEqual(waits, { state: "waiting", about: "discovery", have: 4, over: 6 });
  equal(successNowText(waits, found), "reached, waits for later discovery, 4 of 6");
  const missed = now(rows[0]!, []);
  deepStrictEqual(missed, { state: "not reached", value: 100 });
  const harmed = now(good, times(6, task(1, "approve")));
  equal(
    successNowText(harmed, found),
    "not reached, 0% now; harm to discovery, mean jobs is 1 now",
  );
  // Harm in one's own work shows before the other work has gone on.
  match(successNowText(now({ jobs: 1 }, []), found), /^not reached, 0% now; harm to fix, /);
  const gone = now(good, times(6, { task: "t" }));
  match(successNowText(gone, found), /mean jobs is no longer there$/);
  equal(
    successText(found, guards),
    "Tasks with a rejected review (share where jobs.answer.verdict is \"reject\": " +
      "100% when found, target at most 20%); " +
      "no harm to fix, mean jobs: 2 when found, limit at least 2; " +
      "no harm to discovery, mean jobs: 2 when found, limit at least 2",
  );
});

test("only enough later rows decide, and the newest of them", () => {
  const found = measured(share(), times(8, rows[0]!));
  deepStrictEqual([found.today, found.over], [100, 8]);
  const now = (success: typeof found, later: Row[]) => successNow(success, later, [], noneElse);
  const good = times(8, rows[1]!);
  deepStrictEqual(now(found, good.slice(1)), { state: "waiting", have: 7, over: 8 });
  deepStrictEqual(now(found, [rows[0]!, ...good]), { state: "reached", value: 0 });
  const worse = [...good, rows[0]!, rows[0]!];
  deepStrictEqual(now(found, worse), { state: "not reached", value: 25 });
  const costs = measured(mean("costUsd", { target: 0.5 }), rows);
  const unknown = times(9, task(null, "approve"));
  deepStrictEqual(now(costs, unknown), { state: "waiting", have: 0, over: 5 });
});

test("a problem that no field shows is counted by code its change brings", () => {
  const asked: Success = {
    ...mean("jobs", { target: 0, counted: "Targets judged again without a change" }),
    field: null,
  };
  deepStrictEqual(successErrors(asked, rows, rows), []);
  match(successErrors({ ...asked, number: "share" }, rows, rows).join(), /is a mean, with no test/);
  const found = measured(asked, times(5, rows[0]!));
  deepStrictEqual([found.today, found.over], [null, 5]);
  equal(
    successText(found, []),
    "Targets judged again without a change " +
      "(counted by code that its change brings, target at most 0 each)",
  );
  const now = (counted: Counted | null) => countedNow(found, counted, [], noneElse);
  deepStrictEqual(now(null), { state: "not counted" });
  const before = [120, null, 80];
  deepStrictEqual(now({ before, later: [0, 0] }), { state: "waiting", have: 2, over: 5 });
  const zeros = [0, 0, 0, 0, 0];
  deepStrictEqual(now({ before, later: [90, ...zeros] }), { state: "reached", value: 0 });
  deepStrictEqual(now({ before, later: [90, 0, 0, 0, 0] }), { state: "not reached", value: 18 });
  // Code that does not find the problem where it was cannot show that it is gone.
  const blind = now({ before: [0, 0, null], later: zeros });
  deepStrictEqual(blind, { state: "unproven", value: 0 });
  match(successNowText(blind, found), /finds 0 where the problem was, so it proves nothing/);
  deepStrictEqual(now({ before: [null], later: zeros }), { state: "unproven", value: null });
});

test("retros from before findings had a measure are still read", () => {
  const finding = {
    title: "t",
    problem: "p",
    runs: [{ run: "r1", why: "w" }],
    extent: "e",
    exit: "tooling-debt",
    proposal: "p",
  };
  const old = {
    schemaVersion: 2,
    retroId: "retro-1",
    topic: "fix",
    trial: false,
    endedUtc: "2026-09-01T00:00:00.000Z",
    record: "r",
    lastUtc: "",
    open: [],
    runs: {},
    read: [],
    answer: { outcome: "findings", reason: "why", findings: [finding] },
  };
  const read = RetroDocumentSchema.parse(old);
  deepStrictEqual([read.schemaVersion, read.answer.findings[0]!.success], [4, null]);
  const { counted: _counted, ...withoutCounted } = share();
  const third = RetroDocumentSchema.parse({
    ...old,
    schemaVersion: 3,
    answer: {
      ...old.answer,
      findings: [{ ...finding, success: { ...withoutCounted, today: 40, over: 5 } }],
    },
  });
  deepStrictEqual(
    [third.schemaVersion, third.answer.findings[0]!.guards, third.answer.findings[0]!.success?.today],
    [4, [], 40],
  );
  const { topic: _, ...rest } = old;
  equal(third.answer.findings[0]!.success?.counted, 'share where jobs.answer.verdict is "reject"');
  const first = RetroDocumentSchema.parse({ ...rest, schemaVersion: 1, jobKind: "review" });
  deepStrictEqual([first.topic, first.answer.findings[0]!.success], ["review", null]);
});
