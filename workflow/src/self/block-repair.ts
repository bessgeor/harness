import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  blocksFolder,
  projectBlockFiles,
  projectBlocksFolder,
  readBlocks,
} from "../blocks/block-lists.js";
import { brokenRunIn, type BrokenRun } from "../blocks/broken-run.js";
import { runBlock } from "../blocks/run-block.js";
import { evolutionTrailer } from "../git/change-origin.js";
import { commitSubject, modelsOfSteps } from "../git/commit-subject.js";
import { GoalChangeSchema, validateChange, type GoalChange } from "../goal/goal-schemas.js";
import { SetupError } from "../host/setup-error.js";
import {
  isExpected,
  NotMerged,
  StillWaiting,
  type MergeDependencies,
} from "../publication/merge-once-passed.js";
import type { Patch } from "../repair/patch.js";
import { blockProblems, describeBlockChange } from "./block-change.js";
import {
  blockDevPrompt,
  BlockPlanSchema,
  blockPlanPrompt,
  blockPromptVersion,
  blockReviewPrompt,
  planOf,
  validateBlockPlan,
  type BrokenBlock,
} from "./block-prompts.js";
import { filesAgainst, takeFiles } from "./checkout-update.js";
import {
  blockRepairsFolder,
  heldBack,
  readRepairs,
  recordRepair,
  signatureOf,
  type LoopFailure,
  type Repair,
} from "./failure.js";
import {
  mergeSelfChange,
  openChange,
  selfBranch,
  settleProposals,
  waitForOthers,
  type SelfChange,
} from "./self-publication.js";
import { maximumRounds, roles, waitingMilliseconds, type RepairResult } from "./self-repair.js";
import {
  Ended,
  SelfWork,
  textOf,
  type ChangeScope,
  type SelfWorkDependencies,
} from "./self-work.js";

/** What a repair of a block works with: the project's repository, its folder, git and GitHub. */
export type BlockRepairDependencies = SelfWorkDependencies &
  MergeDependencies & {
    readonly harness: string;
    /** `out/self/`. */
    readonly selfFolder: string;
    readonly newRepairId: () => string;
    /** The folders of the failed run that the jobs may read. */
    readonly runFiles: (loopId: string) => { readonly folders: readonly string[] };
  };

/** The project's block that a failure names, or null when none broke. */
function brokenBlock(harness: string, project: string, run: BrokenRun): BrokenBlock | null {
  const block = readBlocks(harness, project).get(run.block);
  if (block?.home !== "project") return null;
  const files = block.files.map((file) => `${blocksFolder}${file}`);
  const { judging } = projectBlockFiles(harness, project);
  return { block, files, isJudging: files.some((file) => judging.includes(file)) };
}

/**
 * How the block of a commit answers the request it broke on: null when it does, else why not. It
 * works on the same commit as then, in checkouts that are removed afterwards.
 */
async function replay(
  { worktrees, repositoryRoot, signal }: BlockRepairDependencies,
  { block }: BrokenBlock,
  { request, commit }: BrokenRun,
  version: string,
  folder: string,
): Promise<string | null> {
  mkdirSync(folder, { recursive: true });
  const program = join(folder, "blocks");
  const source = join(folder, "source");
  try {
    worktrees.addDetached(program, version);
    if (commit !== null) worktrees.addDetached(source, commit);
    const { schemaVersion: _version, block: _name, folders, ...work } = request;
    const at = commit === null ? folders.work : source;
    await runBlock(
      // One that is not the project's leaves no broken run of its own.
      { ...block, home: "pack", folder: projectBlocksFolder(program) },
      { ...work, folders: { project: repositoryRoot, work: at } },
      join(folder, "run"),
      signal === undefined ? {} : { signal },
    );
    return null;
  } catch (error) {
    if (signal?.aborted === true || !(error instanceof SetupError)) throw error;
    return error.message;
  } finally {
    worktrees.remove(program);
    if (commit !== null) worktrees.remove(source);
  }
}

/**
 * After a failure in which a block of the project's own broke: repairs the block in the project's
 * repository, publishes the repair there as a pull request, merges it once CI passed and takes it
 * into the project's checkout. A block that judges the loop's work only gets a proposal, which the
 * loop leaves open. Null when no block broke, or the cause lies elsewhere: then it is the harness
 * that is looked at. What fails is the result, never an error; only an interruption is one.
 */
export async function repairBlock(
  dependencies: BlockRepairDependencies,
  failure: LoopFailure,
): Promise<RepairResult | null> {
  const { git, host, repositoryRoot, now, log, names, settings, signal } = dependencies;
  const records = blockRepairsFolder(dependencies.selfFolder);
  let repair: Repair | null = null;
  const record = (change: Partial<Repair>) => {
    repair = { ...repair!, ...change };
    recordRepair(records, repair);
  };
  const end = (outcome: Repair["outcome"], reason: string | null) =>
    record({ outcome, reason, endedUtc: now().toISOString() });
  try {
    const run = brokenRunIn(failure.log);
    const broken = run === null ? null : brokenBlock(dependencies.harness, repositoryRoot, run);
    if (run === null || broken === null) return null;
    const { block, files, isJudging } = broken;
    const changePath = (id: string) => join(records, id, "change.json");

    /** The default branch's version of the block's files, committed here. */
    const takeIn = (commit: string, title: string) =>
      takeFiles(git, repositoryRoot, commit, files, `${commitSubject("chore", "blocks", null, title)}\n\n${evolutionTrailer}\n`);
    const subjectOf = ({ models, plan }: SelfChange) =>
      commitSubject("fix", "blocks", modelsOfSteps(models), plan.title);
    const publish = async (change: SelfChange, commit: string): Promise<RepairResult> => {
      const { repairId, plan } = change;
      const branch = selfBranch(change);
      await waitForOthers(dependencies, branch);
      const title = subjectOf(change);
      const body = describeBlockChange(change, broken, names);
      const base = host.defaultBranch();
      const opened = openChange(dependencies, { branch, title, body }, commit, base);
      record({ pullRequest: opened.url });
      if (isJudging) {
        record({ outcome: "proposed", reason: null });
        return waits(opened.url);
      }
      log(`Repair ${repairId}: ${opened.url} is open; waiting for CI.`);
      await mergeSelfChange(dependencies, opened, commit);
      end("merged", null);
      takeIn(host.fetch(host.defaultBranch())!, `take in the repair of the block ${block.name}`);
      return { goOn: true, reason: `${opened.url} repaired "${plan.title}"` };
    };
    const waits = (pullRequest: string): RepairResult => ({
      goOn: false,
      waitsFor: pullRequest,
      reason:
        `the proposal ${pullRequest} waits for a review. It changes a block that judges the work, ` +
        "so the loop may not merge it: merge or close it",
    });

    const open = settleProposals(host, readRepairs(records), now, (item) =>
      recordRepair(records, item),
    );
    const branch = host.defaultBranch();
    const base = host.fetch(branch);
    if (base === null) throw new SetupError(`The remote repository has no branch ${branch}.`);
    // A person may have merged a proposal, also with changes, or mended the block themselves.
    const { differ, changedHere } = filesAgainst(git, repositoryRoot, base, files);
    if (differ && changedHere)
      return { goOn: false, reason: `the block '${block.name}' here is not the one on ${branch}` };
    if (differ) {
      takeIn(base, `take in the block ${block.name} of ${branch}`);
      const reason = `${branch} held a newer block '${block.name}', which runs now`;
      return { goOn: true, reason };
    }
    if (open.length > 0) return waits(open.at(-1)!.pullRequest!);

    const earlier = readRepairs(records);
    const signature = signatureOf(failure);
    const waiting = earlier.filter((item) => item.outcome === "waiting").at(-1);
    if (waiting !== undefined) {
      repair = waiting;
      const text = textOf(changePath(waiting.repairId));
      const kept = text === null ? null : (JSON.parse(text) as SelfChange);
      if (now().getTime() - Date.parse(waiting.startedUtc) > waitingMilliseconds)
        end("not_merged", `it could not be published within a week: ${waiting.reason}`);
      else if (kept === null || waiting.commit === null) end("gave_up", "its record is gone");
      // That of another block waits until that one breaks again.
      else if (kept.files.every((path) => files.includes(path)))
        return await publish(kept, waiting.commit);
      repair = null;
    }
    // What was found to lie elsewhere stays the harness's to look at.
    const last = earlier.filter((item) => item.signature === signature).at(-1);
    if (last?.outcome === "out_of_reach") return null;
    const held = heldBack(readRepairs(records), signature, now());
    if (held !== null) return { goOn: false, reason: held };

    const [writes, reads] = [settings.jobs["self-dev"]!, settings.jobs["self-review"]!];
    if (writes.provider === reads.provider && writes.model === reads.model)
      return { goOn: false, reason: "the profile gives self-dev and self-review the same model" };
    const repairId = dependencies.newRepairId();
    const folder = join(records, repairId);
    mkdirSync(folder, { recursive: true });
    repair = {
      repairId, loopId: failure.loopId, signature, startedUtc: now().toISOString(),
      endedUtc: null, outcome: "running", reason: null, pullRequest: null, commit: null,
    };
    record({});
    log(`Repair ${repairId}: the block '${block.name}' broke; it runs once more on its request.`);
    if ((await replay(dependencies, broken, run, base, join(folder, "before"))) === null) {
      end("not_code", "the block answers the same request now");
      return { goOn: true, reason: `the block '${block.name}' answers the same request now` };
    }
    const { folders: readable } = dependencies.runFiles(failure.loopId);
    const shown = ["broken.json", "request.json", "output.log", "answer.json"].flatMap((name) => {
      const text = textOf(join(run.folder, name));
      return text === null ? [] : [[name, text] as const];
    });
    const contract = join(dependencies.harness, "workflow", "src", "blocks", "envelope.ts");
    const work = new SelfWork(dependencies, {
      id: repairId, base, folder, subject: "repair", promptVersion: blockPromptVersion, readable,
      context: { ...Object.fromEntries(shown), "contract.ts": readFileSync(contract, "utf8") },
    });
    const answered = await work.answer({
      kind: "self-plan",
      source: { commit: base, branch: null },
      schema: BlockPlanSchema,
      validate: (given) => validateBlockPlan(given, isJudging, names),
      prompt: (paths) => blockPlanPrompt(broken, paths, readable),
    });
    if (answered.outcome !== "repair") {
      const outcome = answered.outcome === "stuck" ? "gave_up" : answered.outcome;
      throw new Ended(outcome, `${answered.cause} ${answered.reason}`);
    }
    const plan = planOf(answered, isJudging);
    log(`Repair ${repairId}: ${plan.title}`);
    const outside = (patch: Patch) => [
      ...patch.others,
      ...patch.files.map(({ path }) => path).filter((path) => !files.includes(path)),
    ];
    const scope: ChangeScope = {
      folders: [blocksFolder],
      outside,
      broken: (patch) => blockProblems(patch, files, names),
      check: async (tip, checked) => {
        const problem = await replay(dependencies, broken, run, tip, checked);
        return problem === null ? null : `The block still breaks on the same request:\n${problem}`;
      },
    };
    const { tip, output: _output, ...made } = await work.change<GoalChange>({
      reach: "repair", schema: GoalChangeSchema, validate: validateChange, rounds: maximumRounds,
      scope,
      dev: (paths, feedback, { size, goalRules }) =>
        blockDevPrompt(broken, paths, readable, plan, feedback, size, goalRules),
      review: (paths, diff, reviews, _change, _since, goalRules) =>
        blockReviewPrompt(broken, paths, readable, plan, diff, reviews, goalRules),
    });
    const steps = ["Found the cause", "Wrote the change", "Reviewed it"];
    const models = roles.map(([, kind], index) => ({
      step: steps[index]!,
      model: settings.jobs[kind]!.model,
    }));
    const change: SelfChange = { repairId, plan, ...made, models };
    const by = isJudging
      ? "The loop's proposal for a block that judges it."
      : "The loop's repair of a block of this project.";
    const trailers = `Loop-Self: ${repairId}\n${evolutionTrailer}\n`;
    const commit = git(["commit-tree", `${tip}^{tree}`, "-p", base, "-F", "-"], {
      input: `${subjectOf(change)}\n\n${by}\n\n${trailers}`,
    }).trim();
    writeFileSync(changePath(repairId), JSON.stringify(change, null, 2));
    // Keeps the commit from git's cleaning until its branch is pushed.
    git(["update-ref", `refs/${selfBranch(change)}`, commit]);
    record({ commit, outcome: "waiting" });
    return await publish(change, commit);
  } catch (error) {
    if (signal?.aborted === true) throw error;
    const isKnown = error instanceof Ended || error instanceof NotMerged || isExpected(error);
    const reason = isKnown ? (error as Error).message : ((error as Error).stack ?? String(error));
    const last = repair as Repair | null;
    if (last !== null && last.outcome !== "merged" && last.outcome !== "proposed") {
      if (error instanceof Ended) end(error.outcome as Repair["outcome"], reason);
      else if (error instanceof NotMerged && !(error instanceof StillWaiting))
        end("not_merged", reason);
      else if (last.outcome === "waiting") record({ reason });
      else end("gave_up", reason);
    }
    if (error instanceof Ended && error.outcome === "out_of_reach") {
      log(`The block's cause lies elsewhere: ${reason}`);
      return null;
    }
    // What GitHub does not answer says nothing about a proposal: it still waits.
    const open = isExpected(error)
      ? readRepairs(records).filter((item) => item.outcome === "proposed").at(-1)
      : undefined;
    const waitsFor = open === undefined ? {} : { waitsFor: open.pullRequest!, isUnknown: true };
    return { goOn: false, reason, ...waitsFor };
  }
}
