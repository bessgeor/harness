import { adapter, originalApp, type Adapter } from "./adapter.js";

/** What prompts say about the app, from the adapter. */
export const app = adapter.app;

/** The sentence that says what the app is. */
export const appIs = `${app.name} is ${app.kind}.`;

/** The folders an app is run with besides its source, as prompts name them. */
export const inputFoldersText = adapter.inputFolders.map((folder) => `${folder}/`).join(" and ");

/** Those folders with what they hold. */
export const inputsPhrase = () => `${inputFoldersText} its ${originalApp().app.inputs}`;

/** What a project's app keeps in one of its files, in the project's own word. */
export const documentNameOf = ({ app }: Adapter): string => app.document ?? "document";

/** That word of this project. */
export const documentName = documentNameOf(adapter);

/** The form the app opens a fixture file in, by the mode the file was saved in. */
export function formsPhrase(): string {
  const { build, career } = originalApp().forms;
  return `build mode in ${build}, career mode in ${career}`;
}

/** A phrase as the end of one prompt line and the start of the next, which takes its last `words` words. */
export function breakBefore(phrase: string, words: number): readonly [string, string] {
  const parts = phrase.split(" ");
  return [parts.slice(0, -words).join(" "), parts.slice(-words).join(" ")];
}
