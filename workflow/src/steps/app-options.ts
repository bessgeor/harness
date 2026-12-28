import { join } from "node:path";
import { originalApp } from "../adapter.js";

/** The names of the options below, which every start of the capture runner sets itself. */
export const appOptionNames: readonly string[] = [
  "--canonical-exe",
  "--canonical-sha256",
  "--support-files",
  "--app-registry-key",
  "--app-registry-ignored",
  "--saved-mode",
  "--saved-modes",
];

/** The capture runner's options that say what the app under test is; every start of it takes them. */
export function appOptions(): readonly string[] {
  const { executable, originalFolder, originalSha256, supportFiles, registryOptions, savedMode } =
    originalApp();
  return [
    "--canonical-exe",
    join(...originalFolder.split("/"), executable),
    "--canonical-sha256",
    originalSha256,
    "--support-files",
    supportFiles.join(","),
    "--app-registry-key",
    registryOptions.key,
    // An empty value would read as a missing one.
    ...(registryOptions.ignored.length === 0
      ? []
      : ["--app-registry-ignored", registryOptions.ignored.join(",")]),
    ...(savedMode === undefined
      ? []
      : [
          "--saved-mode",
          `${savedMode.root}/${savedMode.element}`,
          "--saved-modes",
          Object.entries(savedMode.modes).map(([text, mode]) => `${text}=${mode}`).join(","),
        ]),
  ];
}
