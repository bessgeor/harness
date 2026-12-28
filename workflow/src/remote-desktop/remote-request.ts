import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { SetupError } from "../host/setup-error.js";
import { readDocument } from "../steps/read-document.js";

/** The folder of the pushed commit that holds what the remote machine is asked for. */
export const requestFolder = ".remote-desktop";
export const requestFile = `${requestFolder}/request.json`;

/** Where the pushed commit holds the app that a capture is of, when it was sent along. */
export const sentAppFolder = `${requestFolder}/app`;

/** The branches whose commits ask a remote machine for desktop work. */
export const requestBranch = (id: string) => `loop-desktop/${id}`;

/** Where the project keeps the settings that its remote runs lay over the app's own. */
export const committedOverlay = "parity/fixtures/overlay";

/** What the workflow of a request uploads: the answer and the folders of its runs. */
export const answerArtifact = "desktop";
export const answerFile = "answer.json";
export const runsFolder = "runs";

/** Why a thread that began on remote machines cannot go on without them. */
export const noRemotePlace =
  "The thread's captures are taken on remote machines, and the local profile has no " +
  "`remoteDesktop`; add it again or start a new thread.";

const relativePath = z
  .string()
  .regex(/^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[^\\:]+$/, "a path inside the project");

/**
 * The second app of a capture: built from the commit, sent along with it, or a copy of the original
 * that notes the methods it runs.
 */
const CapturedAppSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("built") }),
  z.strictObject({ kind: z.literal("sent") }),
  z.strictObject({ kind: z.literal("counting"), library: z.string().regex(/^[\w.-]+\.(?:dll|exe)$/) }),
]);

/** Capture runner calls, as `LevelCapture` makes them on this machine. */
const CaptureWorkSchema = z.strictObject({
  kind: z.literal("capture"),
  cases: z.array(z.string().min(1)).min(1),
  captures: z.array(z.string().min(1)).nullable(),
  /** Where the commit holds the case file: the place it has on this machine. */
  caseFile: relativePath,
  hasOverlay: z.boolean(),
  threshold: z.number().nullable(),
  /** Whether stored pictures of the original may stand for a live run of it. */
  isOriginalStored: z.boolean(),
  app: CapturedAppSchema,
  /** Whether the second app's UI trees are recorded. */
  hasTrees: z.boolean(),
  /** Whether each case gets a run of its own; else one run takes them all. */
  isSplit: z.boolean(),
});

/** The run of a test project that opens windows. */
const TestWorkSchema = z.strictObject({
  kind: z.literal("tests"),
  project: relativePath,
  filter: z.string().nullable(),
});

/** Nothing but the machine's environment, which every answer names. */
const EnvironmentWorkSchema = z.strictObject({ kind: z.literal("environment") });

export const RemoteRequestSchema = z.strictObject({
  id: z.string().regex(/^[0-9a-z-]{8,64}$/),
  label: z.string().min(1),
  work: z.discriminatedUnion("kind", [CaptureWorkSchema, TestWorkSchema, EnvironmentWorkSchema]),
});
export type RemoteRequest = z.infer<typeof RemoteRequestSchema>;
export type RemoteWork = RemoteRequest["work"];
export type CaptureWork = Extract<RemoteWork, { kind: "capture" }>;

const sha256 = z.string().regex(/^[0-9a-f]{64}$/);

const TestOutcomeSchema = z.discriminatedUnion("passed", [
  z.strictObject({
    passed: z.literal(true),
    tests: z.number().int(),
    names: z.array(z.string()),
  }),
  z.strictObject({
    passed: z.literal(false),
    stage: z.enum(["build", "tests"]),
    failures: z.array(z.string()),
    names: z.array(z.string()).optional(),
  }),
]);

export const RemoteAnswerSchema = z.strictObject({
  id: z.string(),
  /** The capture runner's fingerprint of the machine, the same before and after the work. */
  environment: sha256,
  result: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("capture"),
      /** The SHA-256 of the second app's executable. */
      app: sha256,
      /** The status and the folder under `runs/` of each run, in the order of the cases. */
      runs: z
        .array(
          z.strictObject({
            status: z.literal([0, 1, 2]),
            run: z.string().regex(/^[0-9A-Za-z-]+$/),
          }),
        )
        .min(1),
    }),
    z.strictObject({ kind: z.literal("tests"), outcome: TestOutcomeSchema }),
    EnvironmentWorkSchema,
  ]),
});
export type RemoteAnswer = z.infer<typeof RemoteAnswerSchema>;

const MachineSchema = z.strictObject({ environment: sha256 });
const machinePath = (runFolder: string) => join(runFolder, "machine.json");

/** Notes in the folder of a run that a remote machine made it, and in which environment. */
export function noteMachine(runFolder: string, environment: string): void {
  if (existsSync(machinePath(runFolder)))
    throw new SetupError(`${runFolder} names a machine already.`);
  const machine = MachineSchema.parse({ environment });
  writeFileSync(machinePath(runFolder), `${JSON.stringify(machine)}\n`);
}

/**
 * The environment of the remote machine that made a run, or null for a run of this machine. Only
 * pictures of runs with the same answer may be compared with each other.
 */
export function machineOf(runFolder: string): string | null {
  const path = machinePath(runFolder);
  return existsSync(path) ? readDocument(path, MachineSchema).environment : null;
}
