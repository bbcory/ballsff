/**
 * Week-by-week player value (value-timeline.ts) from data the app already keeps: weekly fantasy
 * points (player_stats, full PPR) for the redraft line and the daily dynasty market history for
 * the dynasty line. The redraft build covers every player at once and is saved for six hours;
 * nothing here runs on a timer.
 */
import type { DynastyWeek, RedraftWeek } from "./value-timeline";

export interface ValueTimeline {
  season: number; week: number; position: string;
  /** The league this was opened from: its format decides which line shows first. */
  dynastyLeague: boolean; superflex: boolean;
  redraft: RedraftWeek[];
  dynasty: DynastyWeek[];
}

async function allRedraft(season: number, week: number): Promise<Record<string, RedraftWeek[]>> {
  const { durableLab } = await import("./lab-cache.server");
  return durableLab(`value-timeline:redraft:v1:${season}:${week}`, 6 * 3_600_000, 7 * 86_400_000, async () => {
    const [{ supabaseAdmin }, { redraftTimelines }] = await Promise.all([import("@/integrations/supabase/client.server"), import("./value-timeline")]);
    const rows: { player_id: string; week: number; pts_ppr: number }[] = [];
    for (let from = 0; from < 40_000; from += 1000) {
      const { data } = await supabaseAdmin.from("player_stats").select("player_id, week, pts_ppr").eq("season", season).eq("season_type", "regular").order("week").order("player_id").range(from, from + 999);
      rows.push(...((data ?? []) as typeof rows));
      if ((data ?? []).length < 1000) break;
    }
    const ids = [...new Set(rows.map((r) => r.player_id))];
    const pos = new Map<string, string>();
    for (let i = 0; i < ids.length; i += 300) {
      const { data } = await supabaseAdmin.from("nfl_players").select("id, position").in("id", ids.slice(i, i + 300)).limit(300);
      for (const p of (data ?? []) as { id: string; position: string | null }[]) pos.set(String(p.id), String(p.position ?? "").split("/")[0] ?? "");
    }
    return Object.fromEntries(redraftTimelines(rows.map((r) => ({ playerId: r.player_id, week: Number(r.week), pts: Number(r.pts_ppr) || 0 })), pos));
  });
}

export async function valueTimeline(playerId: string, leagueId: string | null): Promise<ValueTimeline> {
  const [{ currentWeek }, { supabaseAdmin }, { dynastyTimeline }, { tradeValueGrade }, { weekForDate, seasonAnchor }] = await Promise.all([
    import("./lineup.server"), import("@/integrations/supabase/client.server"), import("./value-timeline"), import("./trade-scale"), import("./season-week"),
  ]);
  const { season, week } = await currentWeek();
  const db = supabaseAdmin as unknown as { from: (t: string) => any };
  const since = new Date(seasonAnchor(season).getTime() - 14 * 86_400_000).toISOString().slice(0, 10);
  const [redraftAll, { data: me }, { data: hist }, { data: top }, { data: topSf }, settings] = await Promise.all([
    allRedraft(season, week).catch(() => ({} as Record<string, RedraftWeek[]>)),
    db.from("nfl_players").select("position").eq("id", playerId).maybeSingle(),
    db.from("dynasty_value_history").select("day, value, sf_value").eq("player_id", playerId).gte("day", since).order("day", { ascending: true }).limit(400),
    db.from("dynasty_values").select("value").order("value", { ascending: false }).limit(1),
    db.from("dynasty_values").select("sf_value").order("sf_value", { ascending: false }).limit(1),
    leagueId ? import("./engine.server").then((m) => m.getLeagueSettings(leagueId)).catch(() => null) : Promise.resolve(null),
  ]);
  const maxValue = Number(top?.[0]?.value) || 0, maxSf = Number(topSf?.[0]?.sf_value) || 0;
  const anchor = seasonAnchor(season).getTime();
  const days = ((hist ?? []) as { day: string; value: number; sf_value: number }[]).map((h) => ({ day: String(h.day), value: Number(h.value) || 0, sf: Number(h.sf_value) || 0 })).filter((h) => h.value > 0);
  const dynasty = maxValue > 0
    ? dynastyTimeline(days, (day) => { const t = Date.parse(`${day}T17:00:00Z`); return t < anchor ? 0 : weekForDate(season, new Date(t)); }, (v, sf) => tradeValueGrade(v, sf ? maxSf || maxValue : maxValue))
    : [];
  const { isSuperflexSlots } = await import("./league-settings");
  return {
    season, week, position: String(me?.position ?? "").split("/")[0] ?? "",
    dynastyLeague: settings?.format === "dynasty", superflex: settings ? isSuperflexSlots(settings.slots) : false,
    redraft: redraftAll[playerId] ?? [], dynasty,
  };
}
