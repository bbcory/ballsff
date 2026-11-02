import { z } from "zod";

export const CREATOR_MODES = ["start_sit", "trade", "lineup"] as const;
export type CreatorMode = typeof CREATOR_MODES[number];
export const LINEUP_SLOTS = ["QB", "RB1", "RB2", "WR1", "WR2", "TE", "FLEX", "K", "DEF"] as const;
export const submissionSchema = z.object({
  handle: z.string().trim().min(1).max(40),
  mode: z.enum(CREATOR_MODES),
  preset: z.enum(["ppr", "half", "std", "sf", "tep"]),
  sideA: z.array(z.string().min(1).max(40)).min(1).max(12),
  sideB: z.array(z.string().min(1).max(40)).max(4),
  slots: z.array(z.string().max(12)).max(12).default([]),
  note: z.string().trim().max(280).default(""),
  app: z.boolean().default(false),
}).superRefine((s, ctx) => {
  const all = [...s.sideA, ...s.sideB];
  if (new Set(all).size !== all.length) ctx.addIssue({ code: "custom", message: "A player can only appear once." });
  if (s.mode === "start_sit" && (s.sideA.length !== 1 || s.sideB.length !== 1)) ctx.addIssue({ code: "custom", message: "Select one player on each side." });
  if (s.mode === "trade" && (s.sideA.length > 4 || s.sideB.length < 1)) ctx.addIssue({ code: "custom", message: "Select 1–4 players on each side." });
  if (s.mode === "lineup" && (s.sideB.length || s.slots.length !== s.sideA.length || new Set(s.slots).size !== s.slots.length)) ctx.addIssue({ code: "custom", message: "Assign each lineup player to a unique slot." });
});
export type SubmissionInput = z.infer<typeof submissionSchema>;
export interface StreamSubmission {
  id: string; ticket: number; created_at: string; viewer_handle: string;
  mode: CreatorMode; preset: string; side_a: string[]; side_b: string[]; slots: string[];
  note: string; is_app_user: boolean; status: "pending" | "answered" | "skipped";
  verdict: string | null; creator_note: string; answered_at: string | null;
}
export function eligibleSlot(pos: string, slot: string) {
  if (slot === "FLEX") return ["RB", "WR", "TE"].includes(pos);
  if (slot === "SFLEX") return ["QB", "RB", "WR", "TE"].includes(pos);
  return pos === slot.replace(/[0-9]/g, "");
}
export function orderQueue(rows: StreamSubmission[]) {
  return [...rows].sort((a, b) => Number(b.is_app_user) - Number(a.is_app_user) || a.ticket - b.ticket);
}
export const modeLabel = (mode: CreatorMode) => mode === "start_sit" ? "Start / Sit" : mode === "trade" ? "Trade" : "Rate my lineup";