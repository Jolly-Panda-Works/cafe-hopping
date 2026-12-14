import { z } from "zod";

export const ColorSchema = z.enum(["apple", "pear", "grapes", "lime", "orange", "blue", "cyan", "pink"]);
export type Color = z.infer<typeof ColorSchema>;
const DisplayColorSchema = z.union([ColorSchema, z.literal("hidden")]);
export type DisplayColor = z.infer<typeof DisplayColorSchema>;
export const VisibilitySchema = z.enum(["simple", "model-1"]);
export type Visibility = z.infer<typeof VisibilitySchema>;
const OutcomeSchema = z.enum(["win", "loss"]).nullable();
export const GameSchema = z.object({
  revision: z.number().int().nonnegative(),
  level: z.number().int().positive(),
  levelCount: z.number().int().positive(),
  visibility: VisibilitySchema,
  tubes: z.array(z.array(DisplayColorSchema)),
  selected: z.number().int().nonnegative().nullable(),
  served: z.array(z.number().int().nonnegative()),
  outcome: OutcomeSchema,
});
export const GameActionSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("start"), level: z.number().int().positive().optional() }),
  z.strictObject({ type: z.literal("select"), revision: z.number().int().nonnegative(), index: z.number().int().nonnegative() }),
  z.strictObject({ type: z.literal("restart"), revision: z.number().int().nonnegative() }),
  z.strictObject({ type: z.literal("advance"), revision: z.number().int().nonnegative() }),
]);
export const GameReplySchema = z.object({
  game: GameSchema,
  reason: z.enum(["empty", "full", "mismatch", "unavailable", "stale"]).optional(),
  move: z.object({ from: z.number(), to: z.number(), amount: z.number(), color: ColorSchema, filled: z.boolean() }).optional(),
});
export const StageDraftSchema = z.object({
  tubes: z.array(z.array(ColorSchema).max(4)).min(3).max(10),
  visibility: VisibilitySchema,
});
export const StageSchema = StageDraftSchema.extend({ level: z.number().int().positive(), revision: z.number().int().nonnegative() });
export type StageDraft = z.infer<typeof StageDraftSchema>;
export type Stage = z.infer<typeof StageSchema>;
export type GameAction = z.infer<typeof GameActionSchema>;
export type GameReply = z.infer<typeof GameReplySchema>;
export type GameView = z.infer<typeof GameSchema>;
