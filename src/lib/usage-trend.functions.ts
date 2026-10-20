import { createServerFn } from "@tanstack/react-start";

export interface UsagePoint {
  week: number;
  snap: number | null;
  tgt: number | null;
  carry: number | null;
  rz: number | null;
  pts: number | null;
}
export interface UsageTrendData { season: number; position: string; points: UsagePoint[] }

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

/** Week-by-week NFL usage (snap %, target share, carry share) for one player by ESPN id. Missed weeks are omitted. */
export const getUsageTrend = createServerFn({ method: "GET" })
  .inputValidator((d: { espnId: string }) => ({ espnId: String(d?.espnId ?? "").slice(0, 20) }))
  .handler(async ({ data }): Promise<UsageTrendData | null> => {
    if (!/^\d+$/.test(data.espnId)) return null;
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: p } = await db.from("nfl_players").select("id, position").eq("espn_id", data.espnId).maybeSingle();
    if (!p) return null;
    const { data: mine } = await db
      .from("player_usage_weekly")
      .select("season, week, team, played, snap_share, targets, carries, rz_targets, rz_carries, points_ppr")
      .eq("player_id", p.id)
      .order("season", { ascending: false })
      .limit(40);
    const season = mine?.[0]?.season;
    if (!season) return null;
    const rows = (mine ?? []).filter((r) => r.season === season && r.played).sort((a, b) => a.week - b.week);
    const teams = [...new Set(rows.map((r) => r.team).filter(Boolean))];
    const totals = new Map<string, { t: number; c: number }>();
    if (teams.length) {
      const { data: team } = await db
        .from("player_usage_weekly")
        .select("team, week, targets, carries")
        .eq("season", season)
        .in("team", teams)
        .limit(5000);
      for (const r of team ?? []) {
        const k = `${r.team}|${r.week}`;
        const cur = totals.get(k) ?? { t: 0, c: 0 };
        cur.t += Number(r.targets ?? 0);
        cur.c += Number(r.carries ?? 0);
        totals.set(k, cur);
      }
    }
    const points = rows.map((r) => {
      const tot = totals.get(`${r.team}|${r.week}`) ?? { t: 0, c: 0 };
      return {
        week: r.week,
        snap: r.snap_share != null && Number(r.snap_share) > 0 ? Math.round(Number(r.snap_share) * 1000) / 10 : null,
        tgt: pct(Number(r.targets ?? 0), tot.t),
        carry: pct(Number(r.carries ?? 0), tot.c),
        rz: Number(r.rz_targets ?? 0) + Number(r.rz_carries ?? 0),
        pts: r.points_ppr != null ? Math.round(Number(r.points_ppr) * 10) / 10 : null,
      };
    });
    return { season, position: String(p.position ?? "").toUpperCase(), points };
  });
