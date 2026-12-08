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

export interface RookieIntel { prospectId: string; college: string; grade: string | null; boardRank: number | null; nflPick: number | null; size: string; classYear: string; note: string | null }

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
  /** Rookie drafts only: quick facts from Prospects (college, our grade, board rank, NFL pick, one-line read). */
  intel?: RookieIntel;
  age?: number | null;
  dynastyValue?: number | null;
  ageMult?: number | null;
  basis?: "dynasty" | "redraft";
  /** Playoff Leagues: expected playoff games for his team, its seed, and a Wild Card bye (a sure 0 in round 1). */
  playoffGames?: number;
  playoffSeed?: number;
  wildCardBye?: boolean;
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
    playoffGames?: number;
    playoffSeed?: number;
    wildCardBye?: boolean;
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

  // Rookie drafts: quick facts from Prospects for each rookie, matched by the feed's athlete id.
  const intel = isRookieBoard ? await rookieIntel(leagueId, ids).catch(() => new Map<string, RookieIntel>()) : new Map<string, RookieIntel>();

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
    } else if (p.basis === "dynasty" || settings.format === "playoff") {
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
      ...(intel.has(p.id) ? { intel: intel.get(p.id)! } : {}),
      age: p.age ?? null,
      dynastyValue: p.dynastyValue ?? null,
      ageMult: p.ageMult ?? null,
      basis: p.basis ?? "redraft",
      ...(p.playoffGames != null ? { playoffGames: p.playoffGames, playoffSeed: p.playoffSeed, wildCardBye: Boolean(p.wildCardBye) } : {}),
    };
  });
}

/**
 * Board for a mock draft that isn't tied to a league's saved settings (or that
 * mocks the other format): ranked exactly like rankedNflDraftPool — dynasty
 * through nflDynastyBoard, redraft by value over a replacement starter — then
 * dressed with the same projection, tier, bye and form fields as the real room.
 */
export async function getCustomMockBoard(settings: LeagueSettings, mode: "dynasty" | "redraft", limit = 600): Promise<DraftBoardPlayer[]> {
  const state = await currentWeek();
  return cached(`mock-board:${mode}:${state.season}:${state.week}:${JSON.stringify([settings.scoring, settings.slots, settings.teamCount])}`, 5 * 60_000, async () => {
    const conn = await db();
    const allowed = ["QB", "RB", "WR", "TE", ...(settings.slots.some((s) => s.slot === "K" && s.count > 0) ? ["K"] : []), ...(settings.slots.some((s) => s.slot === "DEF" && s.count > 0) ? ["DEF"] : [])];
    const { data: rows } = await conn
      .from("nfl_players")
      .select("id, full_name, position, nfl_team, injury_status, headshot_url, ppr_rank, age, years_exp")
      .eq("is_fantasy", true).eq("is_active", true).in("position", allowed)
      .order("proj_ppr", { ascending: false, nullsFirst: false })
      .limit(1500);
    const players = (rows ?? []) as { id: string; full_name: string; position: string | null; nfl_team: string | null; injury_status: string | null; headshot_url: string | null; ppr_rank: number | null; age: number | null; years_exp: number | null }[];
    const throughWeek = Math.max(settings.schedule.regular_season_weeks, ...settings.schedule.playoff_weeks);
    const values = await loadPlayerValues(settings, { throughWeek });
    const weeksLeft = values.context.weeksLeft || 1;
    const byId = new Map(players.map((p) => [p.id, p]));

    let ordered: { id: string; dynastyValue: number | null; ageMult: number | null }[];
    if (mode === "dynasty") {
      const { nflDynastyBoard } = await import("./dynasty-rank.server");
      const board = await nflDynastyBoard({ settings, values });
      ordered = board.filter((r) => byId.has(r.id)).map((r) => ({ id: r.id, dynastyValue: r.score, ageMult: r.ageMult }));
    } else {
      const { rankDraftPool } = await import("./draft-ranking");
      const pool = players.map((p) => ({ id: p.id, position: normalizeGroup(p.position ?? ""), rank: p.ppr_rank ?? 9999 }));
      ordered = rankDraftPool(pool, values.ros, values.pool, settings).map((p) => ({ id: p.id, dynastyValue: null, ageMult: null }));
    }
    ordered = ordered.slice(0, limit);
    const ids = ordered.map((o) => o.id);
    const [bye, form] = await Promise.all([
      byeWeeks(state.season),
      recentForm(state.season, state.week, ids, settings, new Map(ids.map((id) => [id, normalizeGroup(byId.get(id)?.position ?? "")]))),
    ]);
    return ordered.map((o, i) => {
      const p = byId.get(o.id)!;
      const pos = normalizeGroup(p.position ?? "");
      const ros = values.ros.get(p.id) ?? 0;
      const replacement = values.pool[pos]?.[draftReplacementIndex(settings, pos)] ?? 0;
      const rank = i + 1;
      const tier = rank <= settings.teamCount ? 1 : rank <= settings.teamCount * 3 ? 2 : rank <= settings.teamCount * 7 ? 3 : 4;
      const team = (p.nfl_team ?? "").toUpperCase();
      return {
        id: p.id,
        name: p.full_name,
        position: pos,
        nflTeam: team,
        injury: p.injury_status ?? "",
        headshot: p.headshot_url ?? null,
        rank,
        adp: null,
        proj: Math.round((ros / weeksLeft) * 10) / 10,
        vor: Math.round(Math.max(0, ros - replacement) * 10) / 10,
        tier,
        tierLabel: TIER_LABELS[tier - 1] ?? "Depth",
        bye: bye.get(team) ?? null,
        form: form.get(p.id) ?? [],
        rookieLabel: null,
        age: p.age ?? null,
        dynastyValue: o.dynastyValue,
        ageMult: o.ageMult,
        basis: mode,
      };
    });
  });
}

/**
 * The live draft room's player list. The heavy part (every player's values, form, byes)
 * is built once and cached for the whole draft (15 min fresh, served stale while it
 * rebuilds); each request only drops players already on rosters. If building fails, a
 * plain ranked list from the database is returned instead of nothing.
 */
export async function getRoomBoard(leagueId: string, limit = 400): Promise<DraftBoardPlayer[]> {
  const conn = await db();
  const { data: dr } = await conn.from("drafts").select("kind").eq("league_id", leagueId).maybeSingle();
  if (dr?.kind === "rookie") return getEnrichedBoard(leagueId, limit);
  const [settings, state] = await Promise.all([getLeagueSettings(leagueId), currentWeek()]);
  const { draft: _d, ...rankingSettings } = settings;
  void _d;
  const key = `room-board-v1:${leagueId}:${state.season}:${state.week}:${JSON.stringify(rankingSettings)}`;
  let all: DraftBoardPlayer[] = [];
  try {
    const { durableLab } = await import("./lab-cache.server");
    all = await durableLab(key, 15 * 60_000, 24 * 3600_000, () => getEnrichedBoard(leagueId, 700, true));
  } catch (e) {
    console.error("room board build", e);
  }
  if (!all.length) all = await basicBoard(700);
  const { data: taken } = await conn.from("roster_spots").select("player_id").eq("league_id", leagueId);
  const gone = new Set((taken ?? []).map((r) => r.player_id as string));
  return all.filter((p) => !gone.has(p.id)).slice(0, limit);
}

/** Last resort: active fantasy players by rank, straight from the database. */
async function basicBoard(limit: number): Promise<DraftBoardPlayer[]> {
  const conn = await db();
  const { data } = await conn
    .from("nfl_players")
    .select("id, full_name, position, nfl_team, injury_status, headshot_url, ppr_rank, age")
    .eq("is_fantasy", true).eq("is_active", true).in("position", ["QB", "RB", "WR", "TE", "K", "DEF"])
    .order("ppr_rank", { ascending: true, nullsFirst: false })
    .limit(limit);
  return (data ?? []).map((p, i) => ({
    id: p.id as string,
    name: (p.full_name as string) ?? "",
    position: normalizeGroup((p.position as string) ?? ""),
    nflTeam: ((p.nfl_team as string | null) ?? "").toUpperCase(),
    injury: (p.injury_status as string | null) ?? "",
    headshot: (p.headshot_url as string | null) ?? null,
    rank: (p.ppr_rank as number | null) ?? i + 1,
    adp: null,
    proj: 0,
    vor: 0,
    tier: 4,
    tierLabel: "Depth",
    bye: null,
    form: [],
    rookieLabel: null,
    age: (p.age as number | null) ?? null,
  }));
}

/**
 * Player id → Prospects facts for a league's rookie draft class. The link is the draft feed's
 * athlete id (nfl_players.espn_id = the prospect's espnId), never a name. A rookie the link
 * doesn't find simply has no intel line.
 */
async function rookieIntel(leagueId: string, playerIds: string[]): Promise<Map<string, RookieIntel>> {
  const out = new Map<string, RookieIntel>();
  if (!playerIds.length) return out;
  const conn = await db();
  const { data: dr } = await conn.from("drafts").select("season").eq("league_id", leagueId).maybeSingle();
  const year = Number(dr?.season) || new Date().getFullYear();
  const board = await (await import("./prospects.server")).prospectBoard("nfl", year);
  const byEspn = new Map(board.rows.flatMap((r) => (r.espnId ? [[String(r.espnId).replace(/^c:/, ""), r] as const] : [])));
  if (!byEspn.size) return out;
  for (let i = 0; i < playerIds.length; i += 200) {
    const { data } = await conn.from("nfl_players").select("id, espn_id").in("id", playerIds.slice(i, i + 200)).limit(200);
    for (const r of (data ?? []) as { id: string; espn_id: string | null }[]) {
      const row = r.espn_id ? byEspn.get(String(r.espn_id)) : undefined;
      if (row) out.set(String(r.id), { prospectId: row.id, college: row.school, grade: row.grade?.letter ?? null, boardRank: row.rank, nflPick: row.mockPick, size: row.size, classYear: row.classYear, note: row.tag ?? null });
    }
  }
  return out;
}

