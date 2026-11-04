import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { isSportKey, type SportKey } from "@/lib/sports-config";

/** Public injury board for one sport. */
export const getStatusBoardData = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string }) => ({
    sport: (isSportKey(input?.sport) ? input.sport : "nfl") as SportKey,
  }))
  .handler(async ({ data }) => {
    const { getStatusBoard } = await import("@/lib/status-board.server");
    const rows = await getStatusBoard(data.sport).catch(() => []);
    return { rows };
  });

/** Finds the fantasy player linked to an ESPN athlete id (NFL only). */
export const findFantasyPlayer = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; espnId?: string }) => ({
    sport: String(input?.sport ?? ""),
    espnId: String(input?.espnId ?? "").replace(/\D/g, "").slice(0, 16),
  }))
  .handler(async ({ data }) => {
    if (!data.espnId) return { playerId: null as string | null, name: null as string | null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.sport === "nba" || data.sport === "mlb" || data.sport === "nhl") {
      const { data: fp } = await supabaseAdmin.from("fantasy_players").select("id, full_name").eq("sport", data.sport).eq("id", data.espnId).maybeSingle();
      return { playerId: (fp?.id as string | undefined) ?? null, name: (fp?.full_name as string | undefined) ?? null };
    }
    if (data.sport !== "nfl") return { playerId: null as string | null, name: null as string | null };
    const { data: row } = await supabaseAdmin.from("nfl_players").select("id").eq("espn_id", data.espnId).limit(1).maybeSingle();
    return { playerId: (row?.id as string | undefined) ?? null, name: null as string | null };
  });

/** Current injury detail for one player (only when he is on the report). */
export const getInjuryDetailData = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; athleteId?: string }) => ({
    sport: (isSportKey(input?.sport) ? input.sport : "nfl") as SportKey,
    athleteId: String(input?.athleteId ?? "").replace(/\D/g, "").slice(0, 16),
  }))
  .handler(async ({ data }) => {
    if (!data.athleteId) return { active: false as const };
    const { getInjuryDetail } = await import("@/lib/injury-detail.server");
    return getInjuryDetail(data.sport, data.athleteId).catch(() => ({ active: false as const }));
  });

/** Fantasy impact, timeline, recovery odds and next game for every board row. */
export const getStatusExtrasData = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string }) => ({
    sport: (isSportKey(input?.sport) ? input.sport : "nfl") as SportKey,
  }))
  .handler(async ({ data }) => {
    const { getStatusExtras } = await import("@/lib/status-extras.server");
    return getStatusExtras(data.sport).catch(() => ({ extras: {}, games: {}, returning: [] }));
  });

/** ESPN athlete ids on the signed-in user's fantasy rosters for one sport. */
export const getMyStatusRoster = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string }) => ({
    sport: (isSportKey(input?.sport) ? input.sport : "nfl") as SportKey,
  }))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { data: teams } = await db.from("teams_v2").select("id, league_id, leagues!inner(sport)").in("id", await (await import("./team-access.server")).managedTeamIds(context.userId));
    const mine = (teams ?? []).filter((t) => ((t as { leagues?: { sport?: string } }).leagues?.sport ?? "nfl") === data.sport).map((t) => t.id as string);
    if (!mine.length) return { ids: [] as string[] };
    if (data.sport === "nfl") {
      const { data: spots } = await db.from("roster_spots").select("player_id").in("team_id", mine);
      const pids = [...new Set((spots ?? []).map((s) => s.player_id as string))];
      if (!pids.length) return { ids: [] as string[] };
      const { data: ps } = await db.from("nfl_players").select("espn_id").in("id", pids);
      return { ids: (ps ?? []).map((p) => String(p.espn_id ?? "")).filter(Boolean) };
    }
    const { data: ros } = await db.from("fantasy_rosters").select("player_id").in("team_id", mine);
    return { ids: (ros ?? []).map((r) => String(r.player_id)) };
  });
