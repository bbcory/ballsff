import { pagedQuery } from "@/lib/paged-read";
import { createServerFn } from "@tanstack/react-start";

export interface UsagePoint {
  week: number;
  snap: number | null;
  tgt: number | null;
  carry: number | null;
  rz: number | null;
  pts: number | null;
  xfp: number | null;
}
export interface UsageTrendData { season: number; position: string; points: UsagePoint[] }

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

/** Week-by-week NFL usage (snap %, target share, carry share) for one player by ESPN id. Weeks he didn't play are omitted; missing values stay null. */
export const getUsageTrend = createServerFn({ method: "GET" })
  .inputValidator((d: { espnId: string }) => ({ espnId: String(d?.espnId ?? "").slice(0, 20) }))
  .handler(async ({ data }): Promise<UsageTrendData | null> => {
    if (!/^\d+$/.test(data.espnId)) return null;
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: p } = await db.from("nfl_players").select("id, position").eq("espn_id", data.espnId).maybeSingle();
    if (!p) return null;
    const { data: mine } = await db
      .from("nfl_advanced_weekly")
      .select("season, week, team, target_share, carries, fantasy_ppr, stats_json")
      .eq("player_id", p.id)
      .order("season", { ascending: false })
      .limit(40);
    const season = mine?.[0]?.season;
    if (!season) return null;
    const rows = (mine ?? []).filter((r) => r.season === season).sort((a, b) => a.week - b.week);
    const teams = [...new Set(rows.map((r) => r.team).filter((t): t is string => !!t))];
    const carries = new Map<string, number>();
    if (teams.length) {
      const { data: team } = await pagedQuery(db.from("nfl_advanced_weekly").select("team, week, carries").eq("season", season).in("team", teams), 5000);
      for (const r of team ?? []) carries.set(`${r.team}|${r.week}`, (carries.get(`${r.team}|${r.week}`) ?? 0) + Number(r.carries ?? 0));
    }
    const { data: extra } = await db.from("lab_usage_extra").select(`p:players->${data.espnId}`).eq("season", season).maybeSingle();
    const ex = ((extra as { p?: { snap?: Record<string, number>; rz?: Record<string, number> } } | null)?.p) ?? {};
    const points = rows.map((r) => {
      const s = (r.stats_json ?? {}) as Record<string, unknown>;
      return {
        week: r.week,
        snap: ex.snap?.[String(r.week)] ?? null,
        tgt: r.target_share != null ? Math.round(Number(r.target_share) * 1000) / 10 : null,
        carry: pct(Number(r.carries ?? 0), carries.get(`${r.team}|${r.week}`) ?? 0),
        rz: ex.rz?.[String(r.week)] ?? null,
        pts: r.fantasy_ppr != null ? Math.round(Number(r.fantasy_ppr) * 10) / 10 : null,
        xfp: typeof s["xfp"] === "number" ? Math.round((s["xfp"] as number) * 10) / 10 : null,
      };
    });
    return { season, position: String(p.position ?? "").toUpperCase(), points };
  });
