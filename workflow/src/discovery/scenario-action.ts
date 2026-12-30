import { z } from "zod";
import { pressedKeys } from "../inventory/key-proofs.js";
import { messageBoxButtons } from "./job-schemas.js";

/** The actions a scenario may hold: the plan actions as the case file states them, without `optional`. */
export const ScenarioActionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("selectTab"), name: z.string().min(1) }),
  z.strictObject({ type: z.literal("waitFor"), label: z.string().min(1) }),
  z.strictObject({ type: z.literal("wait"), milliseconds: z.number().int().min(0) }),
  z.strictObject({ type: z.literal("capture"), name: z.string().min(1) }),
  z.strictObject({ type: z.literal("setValue"), control: z.string().min(1), value: z.string().min(1) }),
  z.strictObject({ type: z.literal("click"), control: z.string().min(1) }),
  z.strictObject({ type: z.literal("selectItem"), control: z.string().min(1), item: z.string().min(1) }),
  // Without an item the menu is only opened and shown.
  z.strictObject({ type: z.literal("contextMenu"), control: z.string().min(1), item: z.string().min(1).optional() }),
  z.strictObject({ type: z.literal("answerMessageBox"), button: z.enum(messageBoxButtons) }),
  z.strictObject({ type: z.literal("saveReload") }),
  z.strictObject({ type: z.literal("hover"), control: z.string().min(1) }),
  z.strictObject({ type: z.literal("openMenu"), control: z.string().min(1), item: z.string().min(1) }),
  z.strictObject({ type: z.literal("invokeMenu"), control: z.string().min(1), item: z.string().min(1) }),
  // Without an item the press is on a picture, else on the tree node of that text.
  z.strictObject({ type: z.literal("pointerClick"), control: z.string().min(1), item: z.string().min(1).optional() }),
  z.strictObject({ type: z.literal("doubleClick"), control: z.string().min(1), item: z.string().min(1) }),
  // The item is the key.
  z.strictObject({ type: z.literal("pressKey"), control: z.string().min(1), item: z.enum(pressedKeys) }),
  z.strictObject({ type: z.literal("closeDialog") }),
]);
export type ScenarioAction = z.infer<typeof ScenarioActionSchema>;
