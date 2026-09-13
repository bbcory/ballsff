/**
 * Matchup grades built on defense-vs-position (DvP).
 *
 * The question a grade answers is: how well does this week's opponent defend
 * this player's position? We cache what every NFL defense actually gives up to
 * each position, game by game, then score that with the league's own rules and
 * rank all 32 defenses so the full 1-10 scale is always in use.
 */
import { DEFAULT_SCORING, type ScoringRules } from "./league-settings";
import { scoreStatLine, type StatLine } from "./scoring";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const GRADE_POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"] as const;
export type GradePosition = (typeof GRADE_POSITIONS)[number];

/** How many players at a position a real lineup cares about in one NFL game. */
const SLOTS_PER_GAME: Record<string, number> = { QB: 1, RB: 3, WR: 4, TE: 2, K: 1, DEF: 1 };

const PRIOR_SEASON_WEIGHT = 0.35;
const RECENT_BOOST = 1.6;
const RECENT_WEEKS = 4;
const HOME_FACTOR = 1.03;
const AWAY_FACTOR = 0.97;
const DVP_MAX_AGE_MS = 60 * 60 * 1000;

interface FeedRow {
  week?: number;
  team?: string | null;
  opponent?: string | null;
  player_id?: string;
  stats?: Record<string, number> | null;
  player?: { position?: string | null } | null;
}

function feedUrl(season: number, week: number, position: string) {
  return `https://api.sleeper.app/stats/nfl/${season}/${week}?season_type=regular&position[]=${position}&order_by=pts_ppr`;
}

/** Cache one position's weekly stat lines (with team and opponent) for a week. */
async function syncPositionWeek(season: number, week: number, position: string) {
  let rows: FeedRow[];
  try {
    const res = await fetch(feedUrl(season, week, position), { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(String(res.status));
    const body = (await res.json()) as FeedRow[] | null;
    rows = Array.isArray(body) ? body : [];
  } catch {
    return 0;
  }

  const now = new Date().toISOString();
  const seen = new Set<string>();
  const out = rows.flatMap((r) => {
    const id = r.player_id;
    const opponent = (r.opponent ?? "").toUpperCase();
    if (!id || !opponent || seen.has(id)) return [];
    seen.add(id);
    const stats = (r.stats ?? {}) as StatLine;
    return [
      {
        season,
        week,
        external_id: id,
        position,
        team: (r.team ?? "").toUpperCase(),
        opponent,
        points_ppr: Number(stats["pts_ppr"] ?? 0) || 0,
        stats_json: stats as unknown as never,
        updated_at: now,
      },
    ];
  });
  if (out.length === 0) return 0;

  const db = await admin();
  for (let i = 0; i < out.length; i += 400) {
    await db.from("nfl_player_weeks").upsert(out.slice(i, i + 400), { onConflict: "season,week,external_id" });
  }
  return out.length;
}

/** Cache every position for one week. */
export async function syncDvpWeek(season: number, week: number) {
  let stored = 0;
  for (const position of GRADE_POSITIONS) stored += await syncPositionWeek(season, week, position);
  return stored;
}

/** Backfill a range of weeks (used once per season for the prior year). */
export async function backfillDvpSeason(season: number, fromWeek = 1, toWeek = 18) {
  let stored = 0;
  for (let week = fromWeek; week <= toWeek; week++) stored += await syncDvpWeek(season, week);
  return { season, stored };
}

interface WeekRow {
  season: number;
  week: number;
  position: string;
  opponent: string;
  points_ppr: number;
  stats_json: StatLine;
}

async function loadWeekRows(seasons: number[]): Promise<WeekRow[]> {
  const db = await admin();
  const out: WeekRow[] = [];
  for (const season of seasons) {
    let from = 0;
    for (;;) {
      const { data } = await db
        .from("nfl_player_weeks")
        .select("season, week, position, opponent, points_ppr, stats_json")
        .eq("season", season)
        .order("week")
        .range(from, from + 999);
      const batch = (data ?? []) as unknown as WeekRow[];
      out.push(...batch);
      if (batch.length < 1000) break;
      from += 1000;
    }
  }
  return out;
}

/**
 * Recompute the cached defense-vs-position table for a season: for every
 * defense and position, the recency-weighted mean stat line allowed to the
 * players who actually matter in a lineup.
 */
export async function rebuildDvp(season: number) {
  const rows = await loadWeekRows([season, season - 1]);
  if (rows.length === 0) return { rebuilt: 0 };

  const latestWeek = rows.reduce((max, r) => (r.season === season && r.week > max ? r.week : max), 0);

  // group by defense + position + season + week so we can keep only the top slots
  const byGame = new Map<string, WeekRow[]>();
  for (const r of rows) {
    if (!r.opponent) continue;
    const key = `${r.opponent}|${r.position}|${r.season}|${r.week}`;
    const list = byGame.get(key) ?? [];
    list.push(r);
    byGame.set(key, list);
  }

  interface Agg {
    weight: number;
    weeks: Set<string>;
    stats: Record<string, number>;
  }
  const agg = new Map<string, Agg>();

  for (const [key, list] of byGame) {
    const [defense, position, seasonStr, weekStr] = key.split("|") as [string, string, string, string];
    const rowSeason = Number(seasonStr);
    const rowWeek = Number(weekStr);
    const slots = SLOTS_PER_GAME[position] ?? 2;
    const top = [...list].sort((a, b) => b.points_ppr - a.points_ppr).slice(0, slots);

    let weight = rowSeason === season ? 1 : PRIOR_SEASON_WEIGHT;
    if (rowSeason === season && latestWeek > 0 && rowWeek > latestWeek - RECENT_WEEKS) weight *= RECENT_BOOST;

    const aggKey = `${defense}|${position}`;
    const entry = agg.get(aggKey) ?? { weight: 0, weeks: new Set<string>(), stats: {} };
    for (const row of top) {
      entry.weight += weight;
      for (const [stat, value] of Object.entries(row.stats_json ?? {})) {
        if (typeof value !== "number" || !Number.isFinite(value)) continue;
        entry.stats[stat] = (entry.stats[stat] ?? 0) + value * weight;
      }
    }
    if (top.length > 0) entry.weeks.add(`${rowSeason}:${rowWeek}`);
    agg.set(aggKey, entry);
  }

  const now = new Date().toISOString();
  const out = [...agg.entries()].flatMap(([key, entry]) => {
    if (entry.weight <= 0) return [];
    const [defense, position] = key.split("|") as [string, string];
    const mean: Record<string, number> = {};
    for (const [stat, total] of Object.entries(entry.stats)) {
      mean[stat] = Math.round((total / entry.weight) * 1000) / 1000;
    }
    return [
      {
        season,
        defense_team: defense,
        position,
        games: entry.weeks.size,
        sample_weight: Math.round(entry.weight * 100) / 100,
        mean_stats: mean as unknown as never,
        updated_at: now,
      },
    ];
  });

  const db = await admin();
  for (let i = 0; i < out.length; i += 300) {
    await db.from("nfl_dvp").upsert(out.slice(i, i + 300), { onConflict: "season,defense_team,position" });
  }
  return { rebuilt: out.length };
}

/** Refresh the DvP cache when it is stale (hourly), pulling the latest week first. */
export async function ensureDvp(season: number, week: number) {
  const db = await admin();
  const { data } = await db
    .from("nfl_dvp")
    .select("updated_at")
    .eq("season", season)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (data?.updated_at && Date.now() - new Date(data.updated_at).getTime() < DVP_MAX_AGE_MS) return false;
  await syncDvpWeek(season, week).catch(() => 0);
  if (week > 1) await syncDvpWeek(season, week - 1).catch(() => 0);
  await rebuildDvp(season).catch(() => null);
  return true;
}

export interface GradeTable {
  /** 1 (brutal matchup) to 10 (get this player in your lineup). */
  grade: (defenseTeam: string, position: string, isHome?: boolean) => number | null;
  /** League-scored points this defense allows per starting slot at the position. */
  allowed: (defenseTeam: string, position: string) => number | null;
}

const EMPTY_TABLE: GradeTable = { grade: () => null, allowed: () => null };

function percentile(sorted: number[], value: number) {
  if (sorted.length === 0) return 0.5;
  let below = 0;
  let equal = 0;
  for (const v of sorted) {
    if (v < value) below += 1;
    else if (v === value) equal += 1;
  }
  return (below + equal / 2) / sorted.length;
}

/**
 * Build the 1-10 grade lookup for one league's scoring rules. More points
 * allowed at that position means a better matchup, so grade 10 is the softest
 * defense in the league against that position.
 */
export async function getGradeTable(season: number, scoring: ScoringRules = DEFAULT_SCORING): Promise<GradeTable> {
  const db = await admin();
  const { data } = await db
    .from("nfl_dvp")
    .select("defense_team, position, mean_stats, games")
    .eq("season", season);
  const rows = data ?? [];
  if (rows.length === 0) return EMPTY_TABLE;

  const scored = new Map<string, number>();
  const byPosition = new Map<string, number[]>();
  for (const row of rows) {
    if (!row.games) continue;
    const value = scoreStatLine((row.mean_stats ?? {}) as StatLine, row.position, scoring);
    scored.set(`${row.defense_team}|${row.position}`, value);
    const list = byPosition.get(row.position) ?? [];
    list.push(value);
    byPosition.set(row.position, list);
  }
  for (const list of byPosition.values()) list.sort((a, b) => a - b);

  return {
    allowed: (team, position) => scored.get(`${(team || "").toUpperCase()}|${position}`) ?? null,
    grade: (team, position, isHome) => {
      const value = scored.get(`${(team || "").toUpperCase()}|${position}`);
      const spread = byPosition.get(position);
      if (value == null || !spread || spread.length < 8) return null;
      const adjusted = value * (isHome === undefined ? 1 : isHome ? HOME_FACTOR : AWAY_FACTOR);
      const p = percentile(spread, adjusted);
      return Math.max(1, Math.min(10, Math.ceil(p * 10)));
    },
  };
}

/** Scoring rules for a league, falling back to the defaults. */
export async function scoringFor(leagueId: string | null): Promise<ScoringRules> {
  if (!leagueId) return DEFAULT_SCORING;
  const db = await admin();
  const { data } = await db.from("league_settings").select("scoring_json").eq("league_id", leagueId).maybeSingle();
  return { ...DEFAULT_SCORING, ...((data?.scoring_json ?? {}) as Partial<ScoringRules>) };
}
