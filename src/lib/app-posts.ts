/**
 * App posts and other-sport fantasy posts (pure, tested). Everything is
 * snapshotted into the post's config when it's prepared, so the graphic
 * renders with no extra fetches and looks the same at approval and posting.
 *  - Fantasy lists for basketball, hockey, baseball and college football
 *    from the daily Lab pool (hot streaks, pickups, breakouts).
 *  - Live: last night's best finals across every sport, tonight's slate.
 *  - Cards: today's rarest pulls (no usernames; "Hide my pulls" respected upstream).
 *  - Features: a What's New highlight as a feature spotlight.
 */
import { z } from "zod";

export * from "./app-post-kinds";
export * from "./app-post-builders";

/* ------------------------------------------------------------- schema */

const row = z.object({ title: z.string().max(60), sub: z.string().max(90), value: z.string().max(14), unit: z.string().max(14), tag: z.string().max(24) });
const game = z.object({ sport: z.string().max(12), away: z.string().max(8), home: z.string().max(8), as: z.number().nullable(), hs: z.number().nullable(), status: z.string().max(30), note: z.string().max(80) });

export const appPostSchema = z.object({
  kind: z.literal("app_post"),
  type: z.enum(["list", "scores", "feature", "moment"]),
  sport: z.string().max(12),
  headline: z.string().max(100),
  kicker: z.string().max(80),
  caption: z.string().max(280),
  rows: z.array(row).max(6).default([]),
  games: z.array(game).max(6).default([]),
  bullets: z.array(z.string().max(120)).max(4).default([]),
  cta: z.string().max(90),
  /** The question a caption closes on (Games posts). */
  ask: z.string().max(120).default(""),
  /** Big-moment posts: the player and the night. */
  hero: z.object({ name: z.string().max(60), team: z.string().max(12), heat: z.string().max(24), stat: z.string().max(10), unit: z.string().max(14), chips: z.array(z.string().max(30)).max(4), score: z.number().nullable(), result: z.string().max(80) }).nullable().default(null),
  /** Players featured (so the calendar can avoid repeats). */
  ids: z.array(z.string().max(60)).max(6).default([]),
  look: z.enum(["metal", "blitz", "scoreboard", "headline", "carbon"]).default("metal"),
  format: z.enum(["story", "portrait", "square"]).default("portrait"),
});
export type AppPost = z.infer<typeof appPostSchema>;
