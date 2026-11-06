/** QB splits: client → server bridge. Scores with the league's own rules when a league is given. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { QbSplitsView } from "./qb-splits.server";

const input = z.object({
  playerId: z.string().min(1).max(64),
  /** A QB picked by search (our player id). */
  qbPlayerId: z.string().min(1).max(64).nullish(),
  /** App league whose scoring to use (must be readable by the caller). */
  leagueId: z.string().min(1).max(64).nullish(),
  /** Lab scoring preset, when no app league. */
  scoring: z.object({ rec: z.number().min(0).max(2), tePrem: z.number().min(0).max(2), passTd: z.number().min(3).max(6) }).partial().nullish(),
});

export const getQbSplits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.input<typeof input>) => input.parse(d))
  .handler(async ({ data, context }): Promise<QbSplitsView | null> => {
    const { DEFAULT_SCORING } = await import("./league-settings");
    const { labProjectionRules } = await import("./projection-selection");
    let rules = labProjectionRules({ rec: data.scoring?.rec ?? DEFAULT_SCORING.rec, tePrem: data.scoring?.tePrem ?? 0, passTd: data.scoring?.passTd ?? DEFAULT_SCORING.pass_td });
    if (data.leagueId) {
      // RLS: only members can read a league's settings.
      const { data: row } = await context.supabase.from("league_settings").select("scoring_json").eq("league_id", data.leagueId).maybeSingle();
      if (row?.scoring_json && typeof row.scoring_json === "object") rules = { ...DEFAULT_SCORING, ...(row.scoring_json as object) };
    }
    const { getQbSplitsView } = await import("./qb-splits.server");
    return getQbSplitsView(data.playerId, rules, data.qbPlayerId ?? null);
  });

export interface QbOption { id: string; name: string; team: string; headshot: string | null }

/** Active quarterbacks, for picking any QB in the splits panel. */
export const listQbOptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<QbOption[]> => {
    const { data } = await context.supabase
      .from("nfl_players")
      .select("id, full_name, nfl_team, headshot_url, search_rank")
      .eq("position", "QB")
      .eq("is_active", true)
      .order("search_rank", { ascending: true, nullsFirst: false })
      .limit(150);
    return (data ?? []).map((r) => ({ id: r.id, name: r.full_name, team: r.nfl_team ?? "", headshot: r.headshot_url ?? null }));
  });
