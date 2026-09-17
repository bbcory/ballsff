import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Following players and teams in the Scores area.
 *
 * One row per followed player or team, with the alert switches the user picked
 * (game start, scoring plays, final score, news and injuries).
 */

export const ALERT_KEYS = ["games", "scoring", "final", "news"] as const;
export type AlertKey = (typeof ALERT_KEYS)[number];
export type FollowAlerts = Record<AlertKey, boolean>;

export const DEFAULT_ALERTS: FollowAlerts = { games: true, scoring: true, final: true, news: true };

export function normalizeAlerts(value: unknown): FollowAlerts {
  const raw = (value ?? {}) as Partial<Record<AlertKey, unknown>>;
  return {
    games: raw.games !== false,
    scoring: raw.scoring !== false,
    final: raw.final !== false,
    news: raw.news !== false,
  };
}

const alertsSchema = z
  .object({
    games: z.boolean(),
    scoring: z.boolean(),
    final: z.boolean(),
    news: z.boolean(),
  })
  .partial();

const targetSchema = z.object({
  kind: z.enum(["player", "team"]),
  sport: z.string().min(2).max(12),
  refId: z.string().min(1).max(24),
});

export type SportsFollow = {
  kind: "player" | "team";
  sport: string;
  refId: string;
  name: string;
  teamCode: string;
  logo: string;
  alerts: FollowAlerts;
};

/** Everything this user follows in Scores. */
export const listSportsFollows = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("sports_follows")
      .select("kind, sport, ref_id, display_name, team_code, logo, alerts")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const follows: SportsFollow[] = (data ?? []).map((row) => ({
      kind: row.kind as "player" | "team",
      sport: row.sport,
      refId: row.ref_id,
      name: row.display_name ?? "",
      teamCode: row.team_code ?? "",
      logo: row.logo ?? "",
      alerts: normalizeAlerts(row.alerts),
    }));
    return { follows };
  });

/** Start following a player or team, or update which alerts they want. */
export const saveSportsFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      kind: "player" | "team";
      sport: string;
      refId: string;
      name?: string;
      teamCode?: string;
      logo?: string;
      alerts?: Partial<FollowAlerts>;
    }) =>
      targetSchema
        .extend({
          name: z.string().max(120).optional(),
          teamCode: z.string().max(12).optional(),
          logo: z.string().max(400).optional(),
          alerts: alertsSchema.optional(),
        })
        .parse(input),
  )
  .handler(async ({ data, context }) => {
    const alerts = normalizeAlerts({ ...DEFAULT_ALERTS, ...(data.alerts ?? {}) });
    const { error } = await context.supabase.from("sports_follows").upsert(
      {
        user_id: context.userId,
        kind: data.kind,
        sport: data.sport,
        ref_id: data.refId,
        display_name: data.name ?? "",
        team_code: data.teamCode ?? "",
        logo: data.logo ?? "",
        alerts,
      },
      { onConflict: "user_id,kind,sport,ref_id" },
    );
    if (error) throw new Error(error.message);
    return { following: true, alerts };
  });

/** Stop following a player or team. */
export const removeSportsFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { kind: "player" | "team"; sport: string; refId: string }) =>
    targetSchema.parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("sports_follows")
      .delete()
      .eq("user_id", context.userId)
      .eq("kind", data.kind)
      .eq("sport", data.sport)
      .eq("ref_id", data.refId);
    if (error) throw new Error(error.message);
    return { following: false };
  });
