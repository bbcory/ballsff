import { createServerFn } from "@tanstack/react-start";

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
