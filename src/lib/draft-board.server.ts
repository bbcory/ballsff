/**
 * Enriched draft board: everything the draft room's player cards show —
 * headshot, rank, feed ADP, projection in this league's scoring, value over
 * replacement, tier, bye week, last-3-game form, and the rookie class label.
 *
 * The expensive lookups (scoring values, bye map, form, ADP) are cached so the
 * room can poll without re-deriving the league on every tick.
 */
import { getAvailableBoard, getLeagueSettings } from "./engine.server";
import { loadPlayerValues, normalizeGroup } from "./player-value.server";
import type { LeagueSettings } from "./league-settings";
import { rankedNflDraftPool } from "./draft-ranking.server";
import { draftReplacementIndex } from "./draft-ranking";
import { scoreStatLine, type StatLine } from "./scoring";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface DraftBoardPlayer {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
  injury: string;
  headshot: string | null;
  rank: number;
  /** Feed ADP (average pick). Higher = usually drafted later. */
  adp: number | null;
  /** Projected points per game in this league's scoring. */
  proj: number;
  /** Projected points above a replacement-level player at the position. */
  vor: number;
  /** 1 = elite … 4 = depth. */
  tier: number;
  tierLabel: string;
  bye: number | null;
  /** Last up-to-3 fantasy scores, oldest first. */
  form: number[];
  /** Rookie class tier, e.g. "Round 1" — only on rookie boards. */
  rookieLabel: string | null;
  age?: number | null;
  dynastyValue?: number | null;
  ageMult?: number | null;
  basis?: "dynasty" | "redraft";
}

export const TIER_LABELS = ["Elite", "Strong", "Starter", "Depth"] as const;

interface CacheEntry {
  expires: number;
  value: unknown;
}

const cache = new Map<string, CacheEntry>();

async function cached<T>(key: string, ttlMs: number, build: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const value = await build();
  cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

/** Week each NFL team sits out — read off the season schedule. */
function byeWeeks(season: number) {
  return cached(`bye:${season}`, 6 * 60 * 60 * 1000, async () => {
    const conn = await db();
    const { data: games } = await conn
      .from("nfl_games")
      .select("week, home_team, away_team")
      .eq("season", season)
      .order("week");
    const played = new Map<string, Set<number>>();
    for (const g of games ?? []) {
      const week = Number(g.week);
      if (!Number.isFinite(week) || week < 1 || week > 18) continue;
      for (const team of [g.home_team, g.away_team]) {
        if (!team) continue;
        if (!played.has(team)) played.set(team, new Set());
        played.get(team)!.add(week);
      }
    }
    const bye = new Map<string, number>();
    for (const [team, weeks] of played) {
      const last = Math.max(...weeks);
      for (let w = 5; w <= 15; w++) {
        // Only trust a gap the schedule actually covers — a partially loaded
        // season would otherwise report week 5 as everyone's bye.
        if (w >= last) break;
        if (!weeks.has(w)) {
          bye.set(team, w);
          break;
        }
      }
    }
    return bye;
  });
}

/** Fantasy points for the three most recent completed weeks, per player. */
function recentForm(season: number, currentWeek: number, ids: string[], settings: LeagueSettings, positions: Map<string, string>) {
  return cached(`form:${season}:${currentWeek}:${JSON.stringify(settings.scoring)}:${ids.join(",")}`, 5 * 60 * 1000, async () => {
    const out = new Map<string, number[]>();
    if (ids.length === 0 || currentWeek < 1) return out;
    const conn = await db();
    const { data } = await conn
      .from("player_stats")
      .select("player_id, week, stats_json")
      .eq("season", season)
      .lt("week", currentWeek).neq("source", "live")
      .in("player_id", ids.slice(0, 400))
      .order("week", { ascending: false });
    for (const row of data ?? []) {
      const pts = scoreStatLine((row.stats_json ?? {}) as StatLine, positions.get(row.player_id) ?? "", settings.scoring);
      if (!Number.isFinite(pts)) continue;
      const list = out.get(row.player_id) ?? [];
      if (list.length < 3) list.push(pts);
      out.set(row.player_id, list);
    }
    for (const list of out.values()) list.reverse();
    return out;
  });
}

function currentWeek() {
  return cached("nfl-state", 60_000, async () => {
    const data = await import("./lineup.server").then((m) => m.currentWeek()).catch(() => null);
    return {
      season: Number(data?.season ?? new Date().getFullYear()),
      week: Math.max(1, Number(data?.week ?? 1)),
    };
  });
}

const ROOKIE_TIER_RANK: Record<string, number> = { Elite: 1, "Round 1": 1, "Round 2": 2, "Round 3": 3, Depth: 4 };

/**
 * Enriched board for mock drafts: the league's custom player_rankings list
 * (rostered players stay on a mock board), matched against nfl_players for
 * headshots, ADP, projections, injuries and recent form.
 */
export async function getEnrichedCustomBoard(leagueId: string, limit = 500): Promise<DraftBoardPlayer[]> {
  return getEnrichedBoard(leagueId, limit, true);
}

export async function getEnrichedBoard(leagueId: string, limit = 400, includeRostered = false): Promise<DraftBoardPlayer[]> {
  const [settings, state] = await Promise.all([getLeagueSettings(leagueId), currentWeek()]);
  const base = (includeRostered ? (await rankedNflDraftPool(leagueId)).slice(0, limit) : await getAvailableBoard(leagueId, limit)) as Array<{
    id: string;
    name: string;
    position: string;
    nflTeam: string | null;
    injury: string;
    headshot: string | null;
    rank: number;
    tier?: string;
    age?: number | null;
    dynastyValue?: number | null;
    ageMult?: number | null;
    outlook?: number;
    basis?: "dynasty" | "redraft";
  }>;
  if (base.length === 0) return [];

  const isRookieBoard = base.some((p) => typeof p.tier === "string" && p.tier !== "");
  const ids = base.map((p) => p.id);

  const [values, form, bye] = await Promise.all([
    loadPlayerValues(settings, { throughWeek: Math.max(settings.schedule.regular_season_weeks, ...settings.schedule.playoff_weeks) }),
    recentForm(state.season, state.week, ids, settings, new Map(base.map((p) => [p.id, p.position]))),
    byeWeeks(state.season),
  ]);

  const weeksLeft = values.context.weeksLeft || 1;

  return base.map((p) => {
    const pos = normalizeGroup(p.position);
    const ros = values.ros.get(p.id) ?? 0;
    const perGame = p.outlook ?? ros / weeksLeft;
    const replacement = values.pool[pos]?.[draftReplacementIndex(settings, pos)] ?? 0;
    const vor = Math.max(0, ros - replacement);
    const team = (p.nflTeam ?? "").toUpperCase();

    let tier = 4;
    if (isRookieBoard) {
      tier = ROOKIE_TIER_RANK[p.tier ?? ""] ?? 4;
    } else if (p.basis === "dynasty") {
      tier = p.rank <= settings.teamCount ? 1 : p.rank <= settings.teamCount * 3 ? 2 : p.rank <= settings.teamCount * 7 ? 3 : 4;
    } else {
      const pool = values.pool[pos] ?? [];
      const idx = pool.findIndex((v) => v <= ros && v > 0);
      const depthRank = idx === -1 ? pool.length : idx;
      if (depthRank < 6) tier = 1;
      else if (depthRank < 15) tier = 2;
      else if (depthRank < 30) tier = 3;
    }

    return {
      id: p.id,
      name: p.name,
      position: pos,
      nflTeam: team,
      injury: p.injury ?? "",
      headshot: p.headshot ?? null,
      rank: p.rank,
      adp: null,
      proj: Math.round(perGame * 10) / 10,
      vor: Math.round(vor * 10) / 10,
      tier,
      tierLabel: TIER_LABELS[tier - 1] ?? "Depth",
      bye: bye.get(team) ?? null,
      form: form.get(p.id) ?? [],
      rookieLabel: isRookieBoard ? p.tier ?? null : null,
      age: p.age ?? null,
      dynastyValue: p.dynastyValue ?? null,
      ageMult: p.ageMult ?? null,
      basis: p.basis ?? "redraft",
    };
  });
}
