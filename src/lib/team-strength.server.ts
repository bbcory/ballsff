/** Loads league rosters + projections and runs the lineup-first team strength model. */
import { rankStrength, teamStrength, type RankedStrength, type StrengthPlayer } from "./team-strength";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/** Market check: nudge a player's projection at most ±12% toward his public-market position rank. */
export function marketNudge(modelRank: number, marketRank: number | null | undefined): number {
  if (!marketRank || !modelRank) return 1;
  const gap = (modelRank - marketRank) / Math.max(6, modelRank * 0.5);
  return 1 + 0.12 * Math.tanh(gap);
}

export interface LeagueStrength {
  season: number;
  week: number;
  teams: RankedStrength[];
}

export async function computeLeagueStrength(leagueId: string): Promise<LeagueStrength> {
  const db = await admin();
  const { getLeagueSettings } = await import("./engine.server");
  const settings = await getLeagueSettings(leagueId);
  const { loadPlayerValues, marketPositionRanks } = await import("./player-value.server");
  const [values, market, { data: teams }, { data: spots }] = await Promise.all([
    loadPlayerValues(settings),
    marketPositionRanks().catch(() => new Map<string, number>()),
    db.from("teams_v2").select("id").eq("league_id", leagueId),
    db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
  ]);
  const ids = [...new Set((spots ?? []).map((s) => s.player_id as string))];
  const season = values.context.season;
  const [{ data: players }, { data: stats }] = await Promise.all([
    ids.length ? db.from("nfl_players").select("id, full_name, position, nfl_team, injury_status").in("id", ids) : Promise.resolve({ data: [] as never[] }),
    ids.length
      ? db.from("player_stats").select("player_id, week, pts_ppr, source").eq("season", season).eq("season_type", "regular").in("player_id", ids).limit(10000)
      : Promise.resolve({ data: [] as never[] }),
  ]);

  // Bye week per NFL team, from the schedule (only gaps the loaded schedule covers).
  const { data: games } = await db.from("nfl_games").select("week, home_team, away_team").eq("season", season);
  const played = new Map<string, Set<number>>();
  for (const g of games ?? []) for (const tm of [g.home_team, g.away_team]) if (tm) (played.get(tm) ?? played.set(tm, new Set()).get(tm)!).add(Number(g.week));
  const bye = new Map<string, number>();
  for (const [tm, wks] of played) {
    const last = Math.max(...wks);
    for (let w = 5; w < last && w <= 15; w += 1) if (!wks.has(w)) { bye.set(tm, w); break; }
  }

  // Model position rank from league-wide ROS, for the market check.
  const rosByPos = new Map<string, { id: string; ros: number }[]>();
  const pInfo = new Map((players ?? []).map((p) => [p.id as string, p]));
  for (const [id, ros] of values.ros) {
    const pos = (pInfo.get(id)?.position as string | undefined) ?? null;
    if (!pos) continue;
    const list = rosByPos.get(pos) ?? [];
    list.push({ id, ros });
    rosByPos.set(pos, list);
  }
  const modelRank = new Map<string, number>();
  for (const list of rosByPos.values()) list.sort((a, b) => b.ros - a.ros).forEach((p, i) => modelRank.set(p.id, i + 1));

  // Real weekly points, official rows beating live ones.
  const hist = new Map<string, Map<number, { pts: number; official: boolean }>>();
  for (const s of (stats ?? []) as { player_id: string; week: number; pts_ppr: number | null; source: string | null }[]) {
    const m = hist.get(s.player_id) ?? new Map();
    const official = s.source !== "live";
    const prev = m.get(s.week);
    if (!prev || (official && !prev.official)) m.set(s.week, { pts: Number(s.pts_ppr ?? 0), official });
    hist.set(s.player_id, m);
  }

  const byTeam = new Map<string, StrengthPlayer[]>();
  for (const s of spots ?? []) {
    const p = pInfo.get(s.player_id as string);
    if (!p) continue;
    const nudge = marketNudge(modelRank.get(p.id as string) ?? 0, market.get(p.id as string));
    // Feed projects only the next week or two; spread the rest of his ROS total
    // over the remaining non-bye weeks so later weeks aren't zero.
    const raw = values.weekly.get(p.id as string) ?? new Map<number, number>();
    const byeWk = bye.get(String(p.nfl_team ?? ""));
    const missing = values.weeks.filter((w) => !raw.has(w) && w !== byeWk);
    const known = [...raw.values()].reduce((a, b) => a + b, 0);
    const fill = missing.length ? Math.max(0, ((values.ros.get(p.id as string) ?? 0) - known) / missing.length) : 0;
    const weekly = new Map(values.weeks.map((w) => [w, (w === byeWk ? 0 : raw.get(w) ?? fill) * nudge]));
    const h = hist.get(p.id as string);
    const list = byTeam.get(s.team_id as string) ?? [];
    list.push({
      id: p.id as string,
      name: p.full_name as string,
      position: String(p.position ?? "").toUpperCase(),
      weekly,
      injury: (p.injury_status as string | null) ?? null,
      history: h ? [...h.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v.pts) : [],
    });
    byTeam.set(s.team_id as string, list);
  }

  const { replacementLevels } = await import("./player-value");
  const levels = replacementLevels(values.pool, settings.slots, settings.teamCount);
  const nWeeks = Math.max(1, values.weeks.length);
  const replacement = Object.fromEntries(Object.entries(levels).map(([k, v]) => [k, v / nWeeks]));
  const rows = (teams ?? []).map((t) => teamStrength(t.id as string, byTeam.get(t.id as string) ?? [], settings.slots, values.weeks, replacement));
  return { season, week: values.context.week, teams: rows.length ? rankStrength(rows) : [] };
}

/** Save this week's ranks (once per week; later runs overwrite) and return last week's ranks for deltas. */
export async function snapshotAndPrior(leagueId: string, s: LeagueStrength): Promise<Map<string, number>> {
  const db = await admin();
  if (s.teams.length) {
    await db.from("team_strength_snapshots").upsert(
      s.teams.map((t) => ({
        league_id: leagueId,
        season: s.season,
        week: s.week,
        team_id: t.team_id,
        rank: t.rank,
        score: t.score,
        components: { starters: t.starters, depth: t.depth, upside: t.upside, grades: t.grades },
      })),
    );
  }
  const { data } = await db
    .from("team_strength_snapshots")
    .select("team_id, rank, week")
    .eq("league_id", leagueId)
    .eq("season", s.season)
    .lt("week", s.week)
    .order("week", { ascending: false })
    .limit(64);
  const latest = data?.[0]?.week;
  return new Map((data ?? []).filter((r) => r.week === latest).map((r) => [r.team_id, r.rank]));
}
