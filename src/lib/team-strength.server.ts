/** Loads league rosters + projections and runs the lineup-first team strength model. */
import { lineupLosses, rankStrength, teamStrength, type RankedStrength, type StrengthPlayer } from "./team-strength";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/** Market check: nudge a player's projection at most ±12% toward his public-market position rank. */
export function marketNudge(modelRank: number, marketRank: number | null | undefined): number {
  if (!marketRank || !modelRank) return 1;
  const gap = (modelRank - marketRank) / Math.max(6, modelRank * 0.5);
  return 1 + 0.12 * Math.tanh(gap);
}

/** Board check: the commissioner's position rank pulls a projection up to ±20%. */
export function boardNudge(modelRank: number, boardRank: number): number {
  if (!modelRank || !boardRank) return 1;
  const gap = (modelRank - boardRank) / Math.max(5, modelRank * 0.4);
  return 1 + 0.2 * Math.tanh(gap);
}

/** Expected share of remaining games played: hurt players who keep missing time don't project at full health. */
export function availability(status: string | null, weeksPlayed: number[], week: number, byeWk?: number): number {
  const s = (status ?? "").toLowerCase();
  if (!s || s === "active" || s === "healthy") return 1;
  const elapsed = Math.max(0, week - 1 - (byeWk && byeWk < week ? 1 : 0));
  const recent = new Set(weeksPlayed.filter((w) => w >= week - 4));
  const recentPossible = Math.min(4, elapsed) - (byeWk && byeWk >= week - 4 && byeWk < week ? 1 : 0);
  const share = recentPossible > 0 ? Math.min(1, recent.size / recentPossible) : 1;
  const base = s.startsWith("q") ? 0.92 : s.startsWith("d") ? 0.75 : 0.85;
  return Math.max(0.45, base * (0.55 + 0.45 * share));
}

export interface LeagueStrength {
  season: number;
  week: number;
  teams: RankedStrength[];
}

/**
 * computeLeagueStrength from a saved copy (league-copy.server): same league data and under an
 * hour old = no rebuild. For screens. Weekly jobs (power rankings, snapshots) call
 * computeLeagueStrength directly so they always price today's numbers.
 */
export async function leagueStrength(leagueId: string): Promise<LeagueStrength> {
  const { leagueCopy } = await import("./league-copy.server");
  return (await leagueCopy({ key: `strength:v1:${leagueId}`, leagueId, maxAgeMs: 3_600_000, build: () => computeLeagueStrength(leagueId) })).value;
}

export async function computeLeagueStrength(leagueId: string): Promise<LeagueStrength> {
  const db = await admin();
  const { getLeagueSettings } = await import("./engine.server");
  const settings = await getLeagueSettings(leagueId);
  const { loadPlayerValues, marketPositionRanks } = await import("./player-value.server");
  const [values, market, { data: teams }, { data: spots }, { data: boardRows }] = await Promise.all([
    loadPlayerValues(settings),
    marketPositionRanks().catch(() => new Map<string, number>()),
    db.from("teams_v2").select("id").eq("league_id", leagueId),
    db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
    db.from("ranking_board_entries").select("player_id, position_rank"),
  ]);
  // The commissioner's board is the authority on player order; market fills the rest.
  const board = new Map((boardRows ?? []).map((r) => [r.player_id as string, Number(r.position_rank)]));
  const ids = [...new Set((spots ?? []).map((s) => s.player_id as string))];
  const season = values.context.season;
  const [{ data: players }, { data: stats }] = await Promise.all([
    ids.length ? db.from("nfl_players").select("id, full_name, position, nfl_team, injury_status").in("id", ids) : Promise.resolve({ data: [] as never[] }),
    // Every rostered player × every week is thousands of rows: read them all in pages (1,000-row cap).
    ids.length
      ? import("./paged-read").then(({ pageAll }) => pageAll((from, to) => db.from("player_stats").select("player_id, week, pts_ppr, source").eq("season", season).eq("season_type", "regular").in("player_id", ids).order("player_id", { ascending: true }).order("week", { ascending: true }).order("source", { ascending: true }).range(from, to))).then((data) => ({ data }))
      : Promise.resolve({ data: [] as never[] }),
  ]);

  // Bye week per NFL team, from the schedule (only gaps the loaded schedule covers).
  const { data: games } = await db.from("nfl_games").select("week, home_team, away_team").eq("season", season).lte("week", 18);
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

  // Who each manager actually started over the last four weeks (lineup slots, not bench/IR).
  const startedBy = new Map<string, Set<string>>();
  {
    const wk = values.context.week;
    const { data: lus } = await db
      .from("lineups")
      .select("id, team_id, week")
      .eq("league_id", leagueId)
      .gte("week", Math.max(1, wk - 4))
      .lt("week", wk)
      .gte("updated_at", `${season}-07-01`);
    const teamOfLineup = new Map((lus ?? []).map((l) => [l.id as string, l.team_id as string]));
    if (teamOfLineup.size) {
      const { data: ls } = await db.from("lineup_slots").select("lineup_id, slot_type, player_id").in("lineup_id", [...teamOfLineup.keys()]);
      for (const r of ls ?? []) {
        if (!r.player_id || r.slot_type === "BN" || r.slot_type === "IR") continue;
        const tm = teamOfLineup.get(r.lineup_id as string);
        if (tm) (startedBy.get(tm) ?? startedBy.set(tm, new Set()).get(tm)!).add(r.player_id as string);
      }
    }
  }

  const byTeam = new Map<string, (StrengthPlayer & { healthy: number })[]>();
  for (const s of spots ?? []) {
    const p = pInfo.get(s.player_id as string);
    if (!p) continue;
    const pid = p.id as string;
    const mr = modelRank.get(pid) ?? 0;
    const nudge = board.has(pid) ? boardNudge(mr, board.get(pid)!) : marketNudge(mr, market.get(pid));
    const h0 = hist.get(pid);
    const avail = availability(p.injury_status as string | null, h0 ? [...h0.keys()] : [], values.context.week, bye.get(String(p.nfl_team ?? "")));
    // Feed projects only the next week or two; spread the rest of his ROS total
    // over the remaining non-bye weeks so later weeks aren't zero.
    const raw = values.weekly.get(p.id as string) ?? new Map<number, number>();
    const byeWk = bye.get(String(p.nfl_team ?? ""));
    const missing = values.weeks.filter((w) => !raw.has(w) && w !== byeWk);
    const known = [...raw.values()].reduce((a, b) => a + b, 0);
    const fill = missing.length ? Math.max(0, ((values.ros.get(p.id as string) ?? 0) - known) / missing.length) : 0;
    const weekly = new Map(values.weeks.map((w) => [w, (w === byeWk ? 0 : raw.get(w) ?? fill) * nudge * avail]));
    const h = hist.get(p.id as string);
    // Healthy level = the projection before the injury discount. Projections know his role
    // (a handcuff projects as a backup while the starter is healthy), so fill-in games
    // don't inflate him. Real recent games only when the feed has zeroed him out.
    const projHealthy = values.weeks.length ? values.weeks.reduce((n, w) => n + (w === byeWk ? 0 : raw.get(w) ?? fill) * nudge, 0) / values.weeks.length : 0;
    const recentGames = h ? [...h.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v.pts).filter((x) => x > 0).slice(-5) : [];
    const healthy = projHealthy > 1 || recentGames.length < 3 ? projHealthy : recentGames.reduce((a, b) => a + b, 0) / recentGames.length;
    const list = byTeam.get(s.team_id as string) ?? [];
    list.push({
      id: p.id as string,
      name: p.full_name as string,
      position: String(p.position ?? "").toUpperCase(),
      weekly,
      injury: (p.injury_status as string | null) ?? null,
      history: h ? [...h.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v.pts) : [],
      healthy,
    });
    byTeam.set(s.team_id as string, list);
  }

  // Dynasty and keeper leagues grade rooms on dynasty value too (superflex values when QBs start two).
  let dynastyValue: Map<string, number> | undefined;
  const { isDynastyFormat } = await import("./dynasty");
  if (isDynastyFormat(settings.format)) {
    const sf = settings.slots.some((sl) => sl.slot === "SUPERFLEX" && sl.count > 0) || settings.slots.filter((sl) => sl.slot === "QB").reduce((n, sl) => n + sl.count, 0) >= 2;
    const map = await (await import("./dynasty.server")).dynastyValueMap().catch(() => null);
    if (map?.size) dynastyValue = new Map(ids.map((id) => [id, Number((sf ? map.get(id)?.sf : map.get(id)?.value) ?? map.get(id)?.value ?? 0)]));
  }
  const { replacementLevels } = await import("./player-value");
  const levels = replacementLevels(values.pool, settings.slots, settings.teamCount);
  const nWeeks = Math.max(1, values.weeks.length);
  const replacement = Object.fromEntries(Object.entries(levels).map(([k, v]) => [k, v / nWeeks]));
  const rows = (teams ?? []).map((t) => {
    const roster = byTeam.get(t.id as string) ?? [];
    const row = teamStrength(t.id as string, roster, settings.slots, values.weeks, replacement, dynastyValue);
    row.losses = lineupLosses(roster, settings.slots, values.weeks, replacement, startedBy.get(t.id as string) ?? new Set());
    return row;
  });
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
