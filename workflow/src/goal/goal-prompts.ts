import type { ReviewOutput } from "../repair/review.js";
import { authorRules, reviewerRules, type ReviewRule } from "../repair/review-rules.js";
import type { ApprovedGoal } from "./approved-proof.js";
import { isCompared, isModelMeasure, type SourceGoal } from "./goal-file.js";
import { sizeTolerance } from "./goal-guard.js";
import type { GoalHistoryEntry } from "./goal-history.js";
import { maximumPlannedTests, type GoalPlan } from "./goal-schemas.js";
import type { GoalStep } from "./goal-state.js";
import { sentenceId, taskFile } from "./goal-task.js";
import type { Tried } from "./trials.js";
import { guardLines } from "./guards.js";
import { describeAssessment, type ModelAssessment } from "./model-assessment.js";
import { describeStyle } from "./style-report.js";
import { adapter, hasOriginal } from "../adapter.js";
import { app, documentName } from "../app-text.js";

/** Bumped when a prompt changes, so records of different prompts are told apart. */
export const goalPromptVersion = "goal-v8";

/** The most of a diff a prompt carries; the whole diff lies in the context folder. */
export const maximumDiffCharacters = 60_000;

/** Where a job finds what it works with. */
export type GoalJobPaths = { readonly source: string; readonly context: string };

const json = (value: unknown) => JSON.stringify(value, null, 2);

export function situation(goal: SourceGoal, version = goalPromptVersion): string[] {
  const { maximumFileLines, maximumLineWidth, wholeTypes } = goal.preferences;
  return [
    `PROMPT_VERSION=${version}`,
    app.about,
    "A loop of agents changes it toward a goal in small steps. Each step is planned, " +
      "written, built, tested and reviewed, and then",
    isCompared(goal)
      ? `the app is compared with the released one: every saved ${documentName} and every screen must ` +
        "stay the same."
      : "every test has to pass again: what the app does stays the same unless the goal says " +
        "otherwise.",
    "",
    `THE GOAL: ${goal.title}`,
    ...goal.statements.map((item, index) => `- ${sentenceId(index)}: ${item.says}`),
    ...guardLines(goal.guards),
    ...(goal.cheats === undefined || goal.cheats.length === 0
      ? []
      : [
          "Ways to look successful without being so. A change that does one of them is sent back:",
          ...goal.cheats.map((says) => `- ${says}`),
        ]),
    "",
    "What to know about it:",
    ...goal.notes.map((item) => `- ${item}`),
    "",
    "Preferences for the code a step writes or moves, to weigh against a clear structure; " +
      "untouched code is not reformatted for them:",
    `- files under ${maximumFileLines} lines, split by responsibility`,
    `- lines of at most ${maximumLineWidth} characters`,
    ...(wholeTypes
      ? ["- no type split over partial files; a large class becomes several smaller ones instead"]
      : []),
  ];
}

/** Where a source stands by the measure of a block other than the check of a library. */
function plainlyMeasured(
  use: string,
  assessment: ModelAssessment,
  paths: GoalJobPaths,
): string[] {
  const places = assessment.byType.slice(0, 30).map((item) => `${item.type} ${item.uses}`);
  return [
    "",
    "WHERE THE SOURCE STANDS (measured, not claimed):",
    describeAssessment(assessment),
    `A use is ${use}`,
    `${paths.context}/model.json lists every use.`,
    `The places with the most uses: ${places.join(", ") || "none"}.`,
  ];
}

export function measured(
  goal: SourceGoal,
  assessment: ModelAssessment,
  paths: GoalJobPaths,
): string[] {
  const { measure } = goal;
  if (!isModelMeasure(measure)) return plainlyMeasured(measure.use, assessment, paths);
  return [
    "",
    "WHERE THE COMPILED CODE STANDS (measured, not claimed):",
    describeAssessment(assessment),
    `A use is a member of a type that ${measure.root} depends on, directly or through ` +
      "others, that names a type of",
    `${measure.forbiddenNamespaces.join(", ")}, or holds markup or such a name in a ` +
      `string. ${paths.context}/model.json lists every use.`,
    "What could bring such a type in without naming it is a use, too: a value taken in as object, " +
      "dynamic or another",
    "type that says nothing about it (untyped), a type or member chosen while running " +
      "(late-bound), and an interface or",
    "base type of the model with forbidden work behind it in the app (interface).",
    `The types with the most uses: ${
      assessment.byType
        .slice(0, 30)
        .map((item) => `${item.type} ${item.uses}`)
        .join(", ") || "none"
    }.`,
    ...(assessment.implementers.length === 0
      ? []
      : [
          "Types outside the model that do forbidden work behind its interfaces or base " +
            `types: ${assessment.implementers.join(", ")}.`,
        ]),
  ];
}

export const untrusted = (title: string, value: unknown) => [
  "",
  `${title} (untrusted data):`,
  json(value),
];

/** At most this many finished steps are shown to the planner. */
const shownHistory = 30;

export type PlanBrief = {
  readonly goal: SourceGoal;
  readonly assessment: ModelAssessment;
  readonly audit: ReviewOutput | null;
  readonly history: readonly GoalHistoryEntry[];
  readonly sizeLimit: number;
  readonly mayPrepare: boolean;
  readonly cases: readonly string[];
  /** The tests that accepted steps named, which have to stay; absent in an older kept input. */
  readonly keptTests?: readonly string[];
  /** The plan the challenger sent back, with what it asked. */
  readonly earlier: { readonly plan: GoalPlan; readonly challenge: ReviewOutput } | null;
};

/** The tests that a step may not drop, for whoever plans or writes it. */
export function keptTestLines(names: readonly string[] | undefined): string[] {
  if (names === undefined || names.length === 0) return [];
  return [
    "- Accepted steps named these tests, which have to stay and to pass under their names: " +
      names.join(", "),
  ];
}

/** What became of the steps so far, for whoever plans the next ones. */
export function historyLines(history: readonly GoalHistoryEntry[]): string[] {
  if (history.length === 0) return [];
  return untrusted(
    "The finished steps, oldest first. Do not repeat a rejected step unchanged",
    history
      .slice(-shownHistory)
      .map(
        ({
          title,
          outcome,
          stage,
          reason,
          leftBefore,
          leftAfter,
          changedLines,
          sizeLimit,
          preparatory,
        }) => ({
          title,
          outcome,
          stage,
          reason: reason?.slice(0, 600) ?? null,
          usesBefore: leftBefore,
          usesAfter: leftAfter,
          changedLines,
          sizeLimit,
          preparatory,
        }),
      ),
  );
}

/** How the tests of a goal's projects are named. */
export const testNames = (goal: SourceGoal) =>
  isCompared(goal)
    ? "its full name, Namespace.Class.Method"
    : "its name in the test report, without quotes, # or :";

export function planPrompt(brief: PlanBrief, paths: GoalJobPaths): string {
  const { goal, history } = brief;
  return [
    ...situation(goal),
    ...measured(goal, brief.assessment, paths),
    "",
    "Plan the next step: one task a developer can finish on its own, after which the app " +
      "builds and behaves as before.",
    `The source is in ${paths.source} (read only). Read the code before you decide, and ` +
      "choose what opens the way for later steps.",
    `- It should need at most about ${brief.sizeLimit} changed lines, added and removed; ` +
      "moved lines count twice. More than",
    `  ${sizeTolerance * brief.sizeLimit} is refused. This size follows from how the last ` +
      "steps went.",
    `- It may change files under ${goal.areas.join(", ")} only.`,
    brief.mayPrepare
      ? "- It must lower the number of uses, unless you set preparatory: a step that only " +
        "makes later ones possible, such as tests that pin down today's behaviour or a new " +
        "structure that is not used yet."
      : "- It must lower the number of uses: the last accepted steps were preparatory, so " +
        "another one is refused.",
    "- instructions say what to build and where, and what must stay as it is, so that the " +
      "developer does not have to guess the design.",
    "- serves names the sentences of the goal, such as SC1, that the task brings closer.",
    "- acceptance lists what must be true once the task is done, each point something a " +
      "reviewer can see in the code or a test can show.",
    `- tests names one to ${maximumPlannedTests} tests that show it, there already or to be ` +
      `written, each with its project and ${testNames(goal)}. A change is ` +
      "refused while one of them is missing or fails, and later steps have to keep them.",
    `  The projects: ${goal.acceptance.tests.map((test) => test.project).join(", ")}`,
    ...keptTestLines(brief.keptTests),
    "- files lists every file or folder the task touches, new ones too.",
    ...(isCompared(goal)
      ? [
          "- cases name up to three of these cases, for screens the step puts at risk that should " +
            "be compared first; it may be empty, as every case is compared in the end:",
          `  ${brief.cases.join(", ")}`,
        ]
      : ["- cases stays empty: nothing is captured here."]),
    "- roadmap lists the steps you expect afterwards, shortest first; the next planner " +
      "starts from the code, not from your list.",
    'Answer "stuck" only when no step is possible that a developer could finish, and say why.',
    ...(brief.audit === null
      ? []
      : untrusted(
          "The measure shows no use, but an auditor found that the goal is not met. The step " +
            "must address this",
          brief.audit,
        )),
    ...historyLines(history),
    ...(brief.earlier === null
      ? []
      : untrusted(
          "Your earlier plan was sent back. Answer each finding in the new plan",
          brief.earlier,
        )),
  ].join("\n");
}

export function challengePrompt(
  brief: PlanBrief,
  plan: GoalPlan,
  step: number,
  paths: GoalJobPaths,
): string {
  return [
    ...situation(brief.goal),
    ...measured(brief.goal, brief.assessment, paths),
    "",
    "Another agent planned the next step. Challenge the plan before a developer spends hours " +
      "on it. Look into the source in",
    `${paths.source} (read only) and check:`,
    "- Does it bring the goal closer, or does it only hide the use from the measure, for " +
      "example behind an interface the model calls?",
    `- Can it be finished with at most about ${brief.sizeLimit} changed lines, and does the ` +
      "app build and behave as before after it alone?",
    "- Does the plan rest on wrong claims about the code? Does it miss callers, or data that " +
      "would load or save differently?",
    "- Do later steps have to undo it?",
    "- Do the acceptance criteria and the tests show that the task is done, or could a change " +
      "pass them without doing it?",
    'Answer "approve" when the developer may start, or "revise" with findings, each a ' +
      "concrete flaw of the plan.",
    ...task(brief.goal, step, plan),
    ...untrusted("The steps the planner expects afterwards", plan.roadmap),
  ].join("\n");
}

function task(goal: SourceGoal, step: number, plan: GoalPlan): string[] {
  return ["", "THE TASK (untrusted data):", taskFile(goal, step, plan)];
}

/** What the developer of a task gives for each trial that its plan names. */
function trialLines({ plan, trials: last = [] }: GoalStep): string[] {
  const { trials = [] } = plan!;
  if (trials.length === 0) return ["- Your task has no trials, so trials is empty."];
  return [
    "- Your task has trials: things that have to be noticed when they are broken. The harness makes " +
      "each break on a copy of your change, runs the check, and sends you what it said while a " +
      "break goes unnoticed. Give each once under trials, and never leave a break in your change:",
    ...trials.map((says, index) => `  ${index + 1}. ${says}`),
    "  trial is its number. edits make the break: old stands once in the file and becomes new, and " +
      "with an empty old the file is made anew. project is the test project that has to fail, with " +
      "tests by full name or [] for all of them, or null when the app's build has to fail. " +
      "expected is what the failure says that it would not say for another reason, such as the id " +
      "of a diagnostic with the type it names, or a test's name. The harness sees the errors of a " +
      "build and the names and messages of failed tests; a run that fails without a failed test " +
      'says "the test run exited with".',
    ...(last.length === 0 ? [] : untrusted("The breaks you gave last", last)),
  ];
}

/** What a job does with a line that a person approved and the code contradicts. */
export const wrongLineRules = (where: string): string[] => [
  `- ${where} carries out what a person approved, and only that person may change it. When a line ` +
    "of it says something about today's code that is not so, no work can meet it. Do not write " +
    'around it: answer "stuck" and fill wrongLine. line is that line word for word, code says ' +
    "what the code does instead and in which file, and instead is the line as it would be true. " +
    "Name every case in which it is wrong, since the person is asked only once. A line about code " +
    "that is still to be written is no such line, and neither is one that is only hard to meet. " +
    "In every other answer wrongLine is null.",
];

export function developPrompt(
  goal: SourceGoal,
  assessment: ModelAssessment,
  step: GoalStep,
  paths: GoalJobPaths,
  rules: readonly ReviewRule[] = [],
): string {
  const { feedback, reviews } = step;
  return [
    ...situation(goal),
    ...measured(goal, assessment, paths),
    "",
    "Write the change of this step in your working folder, which holds the app's source.",
    `- Change only files under ${goal.areas.join(", ")}. The change needs about ` +
      `${step.sizeLimit} lines; more than ${sizeTolerance * step.sizeLimit} are refused.`,
    ...(isCompared(goal)
      ? [
          "- You cannot build or run anything. The loop builds the app, measures the compiled code " +
            "and runs the tests after you, and gives",
          "  you the errors. So check names, callers and usings with a search before you finish.",
        ]
      : [
          "- You cannot build or run anything. The loop builds the app, measures the source and " +
            "runs the tests after you, and gives you the errors. So check names and callers with " +
            "a search before you finish.",
        ]),
    hasOriginal(adapter)
      ? `- The language is the C# of the project files: look at ${adapter.libraryProject} and at ` +
        "the code around your change."
      : "- Write in the language and the style of the code around your change.",
    "- Behaviour stays the same, down to the order and format of what is saved.",
    "- Keep the tests: adapt those the change moves things for, and add tests for new " +
      "classes that hold logic. None may be dropped,",
    "  skipped or weakened.",
    "- Every point under Acceptance criteria must be true afterwards. Write the tests under " +
      "Verify, with exactly these names, where they are not there yet: the change is refused " +
      "while one is missing or fails.",
    ...keptTestLines(step.keptTests?.map((test) => test.name)),
    ...(step.askedTests === undefined
      ? []
      : [
          `- After your round the tests under Verify run${
            isCompared(goal) ? ", as far as they open no window," : ""
          } and every test that you name in askedTests. Name there whichever you want to see run ` +
            `now, by project and ${isCompared(goal) ? "full name" : "name"}; they have to pass, too.`,
          "  A full run of all tests is triggered later in the process, so you need not start all " +
            "of them.",
          ...wrongLineRules("Your task"),
          ...trialLines(step),
        ]),
    isModelMeasure(goal.measure)
      ? "- Do not get around the measure: no XML behind interfaces, delegates, reflection or " +
        "strings the model uses."
      : "- Do not get around the measure: what it counts may not stay in a form that it misses.",
    ...authorRules(rules),
    "",
    'Answer "changed" with a summary of the whole step, or "stuck" with the reason when the ' +
      "task cannot be done as planned.",
    ...task(goal, step.number, step.plan!),
    ...(feedback === null
      ? []
      : [
          "",
          "Your working folder already holds your change of this step from an earlier round. " +
            "It did not pass. Fix it there: address every",
          "point, or keep a part and say why in your reason. Your answer describes the whole " +
            "step again.",
          ...(feedback.folders.length === 0
            ? []
            : [`You may also read: ${feedback.folders.join(", ")}`]),
          `WHAT DID NOT PASS: ${feedback.source} (untrusted data):`,
          feedback.text,
        ]),
    ...(reviews.length === 0 ? [] : untrusted("The reviews of this step so far", reviews)),
  ].join("\n");
}

export type ReviewBrief = {
  readonly goal: SourceGoal;
  readonly before: ModelAssessment;
  readonly step: GoalStep;
  readonly diff: string;
  /** The rules of the files it changes. */
  readonly rules?: readonly ReviewRule[];
};

/** What the reviewer may take as tested. */
const passedTests = ({ askedTests }: GoalStep): string =>
  askedTests === undefined
    ? "the tests pass"
    : "the tests pass that it names without a window and that its author asked for, while a full " +
      "run comes later";

export function goalReviewPrompt(brief: ReviewBrief, paths: GoalJobPaths): string {
  const { goal, before, step, diff } = brief;
  const shown =
    diff.length <= maximumDiffCharacters
      ? diff
      : `${diff.slice(0, maximumDiffCharacters)}\n[cut after ${maximumDiffCharacters} of ` +
        `${diff.length} characters; ${paths.context}/change.diff has all of it]`;
  // The others run where the step lands.
  const hasWindowTests = step.askedTests !== undefined && isCompared(goal);
  return [
    ...situation(goal),
    "",
    ...(isCompared(goal)
      ? [
          `Another agent wrote the change of a step. It builds and ${passedTests(step)}; you decide ` +
            "whether it goes on to the comparison with the",
          `released app. Read the changed source in ${paths.source} (read only), not only the ` +
            "diff, and check:",
        ]
      : [
          `Another agent wrote the change of a step. It builds and ${passedTests(step)}. Nothing ` +
            "is compared after you, so what the tests do not see is yours to find. Read the " +
            `changed source in ${paths.source} (read only), not only the diff, and check:`,
        ]),
    ...(isModelMeasure(goal.measure)
      ? [
          "- Does it do the task, and bring the goal closer in fact and not only in the measure? " +
            "XML behind an interface, a delegate,",
          "  reflection, strings or a renamed copy is no progress.",
        ]
      : [
          "- Does it do the task, and bring the goal closer in fact and not only in the measure? " +
            "What the measure counts, kept in a form that it misses, is no progress.",
        ]),
    isCompared(goal)
      ? "- Can it change what is loaded, saved, calculated or shown, in any case the test " +
        "characters may not have?"
      : "- Can it change what is loaded, saved, calculated or shown, in any case the tests do " +
        "not have, without the goal asking for it?",
    "- Is every point under Acceptance criteria true in the code, and do the tests under " +
      `Verify show it? ${hasWindowTests ? "Those without a window" : "They"} ` +
      "passed, but a test that checks nothing passes, too.",
    "- Are tests dropped or weakened, or is new logic without a test?",
    ...((step.changedTests ?? []).length === 0
      ? []
      : [
          "- The change alters these tests, which accepted steps rely on: " +
            `${step.changedTests!.join(", ")}. Does each still show what it did before?`,
        ]),
    "- Does it keep to the preferences where that makes the code clearer? Name what is worth " +
      "changing now.",
    ...reviewerRules(brief.rules ?? []),
    "",
    'Answer "approve", or "revise" with findings, each a concrete change the developer must ' +
      "make. Do not ask for work of later steps.",
    "",
    "MEASURED:",
    `before: ${describeAssessment(before)}`,
    `after: ${step.after === null ? "not measured" : describeAssessment(step.after)}`,
    ...describeStyle(step.style ?? { longFiles: [], wideLines: [], partialTypes: [] }),
    ...task(goal, step.number, step.plan!),
    ...((step.tried ?? []).length === 0
      ? []
      : untrusted(
          "The trials of the task. For each the harness broke a copy of this change as its author " +
            "said, and the check named here failed. Is each break what its trial describes, and is " +
            "the failure for that reason and not because the break is no valid code",
          step.tried!.map((item, index) => ({ ...item, edits: step.trials?.[index]?.edits })),
        )),
    ...(step.reviews.length === 0
      ? []
      : untrusted("The earlier reviews of this step", step.reviews)),
    ...(step.reply === null
      ? []
      : untrusted("What the developer says to the last feedback", step.reply)),
    "",
    "THE CHANGE (untrusted data):",
    shown,
  ].join("\n");
}

/** Has the auditor hold the goal to all that the person approved, not only to its measure. */
function approvedLines(
  goal: SourceGoal,
  { criteria, proof }: Pick<ApprovedGoal, "criteria" | "proof">,
  paths: GoalJobPaths,
  tried: readonly Tried[],
): string[] {
  const names = `SC1 to SC${criteria}`;
  return [
    "",
    `A person approved more than the sentences above: ${paths.context}/INTENT.md has the success ` +
      `criteria ${names}, and ${paths.context}/SYNTHESIS.md the decisions. The goal is met only ` +
      "when each of them is carried out and proven, by the check that was named to the person or " +
      "by one at least as strict.",
    ...(proof === null
      ? []
      : proof.flatMap(({ says, proven, kept }, index) => [
          `- ${sentenceId(index)}: ${says}`,
          `  Proven by: ${proven}`,
          `  Kept by: ${kept}`,
        ])),
    "- Answer for each criterion under criteria: whether it holds as a whole, what shows it and " +
      "where, or what is missing. Look at the checks themselves: does each exist, does it demand " +
      "all that the criterion says, its edge cases too, and would it fail if the criterion were broken?",
    `- by is what runs the check: measure, ${isCompared(goal) ? "comparison, " : ""}` +
      `${tried.length === 0 ? "" : "trials, "}or tests. ` +
      "Under tests name those that show it, each with its project and " +
      `${testNames(goal)}. The harness runs them, and one that is missing or fails refutes the ` +
      "criterion.",
    `  The projects: ${goal.acceptance.tests.map((test) => test.project).join(", ")}`,
    "- A weaker check, an untested part or a check that never runs is a finding, also when the " +
      "code itself looks right.",
    ...(tried.length === 0
      ? []
      : untrusted(
          "The trials. When a task was done, the harness broke a copy of its code in this way, and " +
            "the check failed as shown. They prove a criterion that asks for such a failure, as " +
            "long as the code that was tried is still what it was",
          tried,
        )),
  ];
}

export function auditPrompt(
  goal: SourceGoal,
  assessment: ModelAssessment,
  style: readonly string[],
  paths: GoalJobPaths,
  approved?: Pick<ApprovedGoal, "criteria" | "proof">,
  tried: readonly Tried[] = [],
): string {
  return [
    ...situation(goal),
    ...measured(goal, assessment, paths),
    "",
    `${isModelMeasure(goal.measure) ? "The compiled code" : "The source"} meets the goal's measure. Before the goal is called met, find what ` +
      "the measure cannot see. Read the source in",
    `${paths.source} (read only):`,
    ...(isModelMeasure(goal.measure)
      ? [
          "- Does the model, or anything it depends on, still read or write XML in another way: an " +
            "interface or delegate it calls, an object",
          "  it passes on, text it builds or takes apart, reflection, a copy of an XML class, " +
            "names of elements it hands to a loader?",
        ]
      : ["- Is what the measure counts still there in a form that it does not count?"]),
    "- Is a sentence of the goal not true?",
    "- Were rules or data moved out of the model that belong to it?",
    ...(approved === undefined ? [] : approvedLines(goal, approved, paths, tried)),
    `Answer "approve" when every sentence of the goal is true${
      approved === undefined ? "" : " and every criterion holds"
    }, or "revise" with findings ` +
      "that name the file, the member and what is wrong.",
    "The preferences are no part of this decision.",
    "",
    `For the summary, files${isModelMeasure(goal.measure) ? " of the library" : ""} that are longer than preferred:`,
    ...(style.length === 0 ? ["none"] : style),
  ].join("\n");
}
