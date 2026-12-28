/** A mode's action list in the form case files had before `modeActions`: `<mode>Actions` beside the other fields. */
const listOfMode = /^([a-z][a-z0-9]*)Actions$/;

/**
 * A case file's document with its modes' action lists in `modeActions`, as the capture runner reads it too. A file that has
 * `modeActions` already, and anything that is no case file, stays as it is, for the schema to judge.
 */
export function withModeActions(document: unknown): unknown {
  if (typeof document !== "object" || document === null || Array.isArray(document) || "modeActions" in document) return document;
  const fields = Object.entries(document).map(([name, value]) => ({ name, value, mode: listOfMode.exec(name)?.[1] }));
  const lists = fields.flatMap(({ mode, value }) => (mode === undefined ? [] : [[mode, value] as const]));
  if (lists.length === 0) return document;
  return {
    ...Object.fromEntries(fields.filter(({ mode }) => mode === undefined).map(({ name, value }) => [name, value])),
    modeActions: Object.fromEntries(lists),
  };
}

/**
 * A registry's case file as it is rendered today, for one rendered when it had an empty `<mode>Actions` for each mode. A list
 * with actions is no rendering of a registry, so it stays and the file differs.
 */
export function withoutModeLists(document: unknown): unknown {
  const read = withModeActions(document);
  if (read === document) return document;
  const { modeActions } = read as { readonly modeActions: Readonly<Record<string, unknown>> };
  const isEmpty = Object.values(modeActions).every((list) => Array.isArray(list) && list.length === 0);
  return isEmpty ? { ...(read as object), modeActions: {} } : read;
}
