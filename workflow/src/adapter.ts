import { join } from "node:path";
import { z } from "zod";
import { ScenarioActionSchema } from "./discovery/scenario-action.js";
import { SetupError } from "./host/setup-error.js";
import { readAtStart } from "./host/setup-exit.js";
import { projectRoot } from "./project-root.js";
import { readDocument } from "./steps/read-document.js";

/** One line of a prompt. */
const text = z.string().regex(/^\S(?:[^\r\n]*\S)?$/);
const name = z.string().regex(/^[\w.-]+$/);
/** A mode a file can be saved in; case names start with it. */
const modeName = z.string().regex(/^[a-z][a-z0-9]*$/);
/** The name of an XML element without a prefix. */
const xmlName = z.string().regex(/^[A-Za-z_][\w.-]*$/);
/** A folder of the repository, with / between its parts and none at its ends. */
const folder = z.string().regex(/^(?!\.{1,2}(?:\/|$))[\w.-]+(?:\/(?!\.{1,2}(?:\/|$))[\w.-]+)*$/);

/** What prompts say about the app. A person words it; nothing here may hint at what the loop has to find out. */
const appWords = {
  /** The app's name, as its executable and its window call it. */
  name: text,
  /** The name people call it by. */
  shortName: text,
  /** What kind of program it is, to follow "<name> is". */
  kind: text,
  /** One sentence on the app and its source folders, for a job that changes the source toward a goal. */
  about: text,
  /** What the app keeps in one of its files, as one word such as "drawing". */
  document: z.string().regex(/^[a-z]+$/).optional(),
};

/** What prompts say besides of an app with an original. */
const originalWords = {
  /** What the folders it is run with hold, to follow "<folders> its". */
  inputs: text,
  /** What the reader of a fixture file's facts gives for each file, to follow "what it says:". */
  fileFacts: text,
};

/** What every project says of itself. */
const project = {
  schemaVersion: z.literal(1),
  /** How the program names itself to other tools. */
  name: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  /** The folders the app is compiled from. A fix may change files under them and nowhere else. */
  compiledFolders: z.array(name).min(1),
  /** The folders an app is run with besides: no build input, staged with each app. */
  inputFolders: z.array(folder),
  /** The folder for the program's state on a machine, in the user's local application data. */
  localDataFolder: name,
};

/** A program and its arguments, started without a shell in a checkout of the source. */
const command = z.array(z.string().min(1)).min(1);
/** What the harness puts its own paths in the place of. */
export const outputMark = "{output}";
export const resultsMark = "{results}";
const holds = (mark: string) => (given: readonly string[]) =>
  given.slice(1).some((part) => part.includes(mark));

/** How a project without an original is built and tested; one with an original has the harness's own way. */
const CommandsSchema = z.strictObject({
  /** Builds the app into the folder `{output}`; without it nothing is built. */
  build: command.refine(holds(outputMark), `an argument has to hold ${outputMark}`).optional(),
  /** The test commands by name. Each writes a JUnit report to the file `{results}`. */
  tests: z.record(
    z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
    command.refine(holds(resultsMark), `an argument has to hold ${resultsMark}`),
  ),
  /** After how many minutes a command that has not ended is stopped. */
  minutes: z.number().int().min(1).max(240),
});
export type ProjectCommands = z.infer<typeof CommandsSchema>;

/** What a project says besides whose app has windows and is compared with an original. */
const original = {
  /** The file name of the app's executable, the original's and every build's. */
  executable: name,
  /** The folder that holds the original app, which is never changed. */
  originalFolder: folder,
  /** The SHA-256 of the original's executable. */
  originalSha256: z.string().regex(/^[0-9a-f]{64}$/),
  /** The files and folders beside the original's executable that an app reads: a run gives both apps copies. */
  supportFiles: z.array(name.regex(/[^.]/)).min(1),
  /**
   * The registry key under the current user that holds the app's own options, which decide what it
   * draws, and how the names of the values there start that are no options.
   */
  registryOptions: z.strictObject({
    key: z.string().regex(/^[\w. -]+(?:\\[\w. -]+)*$/),
    ignored: z.array(name),
  }),
  /** The project file of the app's class library, whose folder is one of the compiled folders. */
  libraryProject: folder,
  /** The file the app's English texts are read from. */
  languageFile: folder,
  /** Types of the app whose use opens a window outside the forms under test. */
  outsideWindows: z.array(name),
  /** The form a fixture file opens in, by the mode it was saved in. */
  forms: z
    .record(modeName, name)
    .refine((forms) => Object.keys(forms).length > 0, "names no mode"),
  /**
   * Where a fixture file, which is XML, says the mode it was saved in: an element directly below
   * the root, and the mode each of its texts stands for. The capture runner refuses a case whose
   * file says another mode. A project whose files have only one mode leaves it out.
   */
  savedMode: z
    .strictObject({
      root: xmlName,
      element: xmlName,
      modes: z.record(z.string().regex(/^[^\s,=]+$/), modeName),
    })
    .optional(),
  /** How the app's code reads a text of the language file by its key: `[<receiver>.]<method>("<key>")`. */
  languageCall: z.strictObject({ receiver: z.string().regex(/^\w+(?:\.\w+)*$/), method: z.string().regex(/^\w+$/) }),
  /**
   * The scenario that proves a changed app saves every fixture file as the original does: case
   * file actions that change the file, save it and open it again, and end with a capture.
   */
  saveProof: z.strictObject({
    scenario: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
    actions: z
      .array(ScenarioActionSchema)
      .refine((actions) => actions.at(-1)?.type === "capture", "the last action is a capture")
      .refine(
        (actions) => actions.some((action) => action.type === "saveReload"),
        "one action saves the file and opens it again",
      ),
  }),
};

const OriginalAppSchema = z.strictObject({
  ...project,
  app: z.strictObject({ ...appWords, ...originalWords }),
  ...original,
});
/** The adapter of a project whose app is compared with an original. */
export type OriginalApp = z.infer<typeof OriginalAppSchema>;

/** Whether the project declares an original app, and with it all that a comparison needs. */
export const hasOriginal = (given: Adapter): given is OriginalApp =>
  given.originalFolder !== undefined;

/**
 * What is true of the one repository the program works on, `workflow/adapter.json`: the names
 * and places that the program must not know by heart. A person writes it. Like a goal, it lies
 * outside everything the loop may change, since several of its values decide what is compared.
 * The values for an app with an original are all there or none is, so that none can be forgotten.
 */
export const AdapterSchema = z
  .strictObject({
    ...project,
    app: z.strictObject({ ...appWords, ...z.object(originalWords).partial().shape }),
    ...z.object(original).partial().shape,
    commands: CommandsSchema.optional(),
  })
  .superRefine(({ app, ...given }, context) => {
    // Only a project whose files have several modes needs `savedMode`.
    const needed = Object.keys(original).filter((key) => key !== "savedMode");
    const values = [
      ...needed.map((key) => [[key], given[key as keyof typeof original]] as const),
      ...Object.keys(originalWords).map(
        (key) => [["app", key], app[key as keyof typeof originalWords]] as const,
      ),
    ];
    const isWithout = [...values.map(([, value]) => value), given.savedMode].every(
      (value) => value === undefined,
    );
    if (isWithout !== (given.commands !== undefined)) {
      const message = isWithout
        ? "is missing, which an app without an original needs"
        : "is only for an app without an original";
      context.addIssue({ code: "custom", path: ["commands"], message });
    }
    if (isWithout) return;
    for (const [path, value] of values)
      if (value === undefined)
        context.addIssue({
          code: "custom",
          path: [...path],
          message: "is missing, which an app with an original needs",
        });
    if (given.forms === undefined) return;
    if (given.savedMode === undefined) {
      if (Object.keys(given.forms).length > 1)
        context.addIssue({
          code: "custom",
          path: ["savedMode"],
          message: "is missing, which an app with several modes needs",
        });
      return;
    }
    const saved = Object.values(given.savedMode.modes);
    for (const mode of new Set([...saved, ...Object.keys(given.forms)]))
      if (!saved.includes(mode) || !Object.hasOwn(given.forms, mode))
        context.addIssue({
          code: "custom",
          path: ["savedMode", "modes"],
          message: `only one of savedMode and forms names the mode '${mode}'`,
        });
  });
export type Adapter = z.infer<typeof AdapterSchema>;

export const adapterPath = join(projectRoot, "workflow", "adapter.json");

/** Reads an adapter; one that cannot be read or does not match its schema is a setup error. */
export function readAdapter(path: string): Adapter {
  return readDocument(path, AdapterSchema);
}

/** The adapter of the project the program works on. */
export const adapter: Adapter = readAtStart(() => readAdapter(adapterPath));

/** The adapter with its values for an app with an original; a project without one is a setup error. */
export function originalApp(given: Adapter = adapter): OriginalApp {
  if (hasOriginal(given)) return given;
  throw new SetupError(
    `The project ${given.name} declares no original app in workflow/adapter.json, so nothing ` +
      "can be captured or compared with one.",
  );
}
