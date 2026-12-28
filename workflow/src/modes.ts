import { z } from "zod";
import { originalApp } from "./adapter.js";

/** A mode a fixture file can be saved in: one that the adapter names a form for. */
export const ModeSchema = z
  .string()
  .refine((mode) => Object.hasOwn(originalApp().forms, mode), "is no mode of workflow/adapter.json");

/** The mode a case's name starts with, `<mode>-<file>`. */
export function modeOfCase(caseName: string): string {
  const mode = caseName.split("-", 1)[0]!;
  return ModeSchema.parse(mode);
}
