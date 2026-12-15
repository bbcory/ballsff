/**
 * Dynasty rankings for football and basketball.
 *
 * Football blends two opinions:
 *   - FantasyCalc dynasty values (crowd-sourced from real dynasty trades) — 60%
 *   - our own model: points per game above a waiver-level starter (league
 *     scoring and lineup), carried over five seasons on the position's age
 *     curve — 40%
 * Both sides are trimmed for durability (games missed over three seasons), and
 * a site admin can nudge a single player up or down (site_settings dynasty_adjust).
 * Basketball has no trusted public dynasty feed, so it is our model only:
 * projected per-game fantasy value on the NBA age curve.
 */
import { pagedQuery } from "@/lib/paged-read";
import { availability, clampAdjust, inactivityMultiplier, regularSeasons, durabilityMultiplier, dynastyAgeMultiplier, dynastyModelValue, dynastyNotes, nbaCurveKey, type DynastyRankRow, type SeasonGames } from "./dynasty-rank";
import type { LeagueSettings } from "./league-settings";
import type { PlayerValueInputs } from "./player-value.server";

type Db = { from: (t: string) => any };

async function db(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Db;
}

const cache = new Map<string, { at: number; rows: DynastyRankRow[] }>();
const TTL = 10 * 60_000;

function norm(p: string | null | undefined) {
  const x = (p ?? "").toUpperCase();
  if (x === "DST" || x === "D/ST") return "DEF";
  if (x === "PK") return "K";
  return x;
}

/** Key in site_settings for site-admin dynasty adjustments: { [playerId]: percent }. */
export const DYNASTY_ADJUST_KEY = "dynasty_adjust";

export async function dynastyAdjustments(): Promise<Record<string, number>> {
  const conn = await db();
  const { data } = await conn.from("site_settings").select("value").eq("key", DYNASTY_ADJUST_KEY).maybeSingle();
  const raw = (data?.value && typeof data.value === "object" ? data.value : {}) as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(raw)) { const n = clampAdjust(v); if (n) out[id] = n; }
  return out;
}

export async function saveDynastyAdjustment(playerId: string, pct: number) {
  const conn = await db();
  const cur = await dynastyAdjustments();
  const n = clampAdjust(pct);
  if (n) cur[playerId] = n; else delete cur[playerId];
  await conn.from("site_settings").upsert({ key: DYNASTY_ADJUST_KEY, value: cur, updated_at: new Date().toISOString() }, { onConflict: "key" });
  cache.clear();
  return cur;
}

/**
 * Games played per regular season for the last three seasons, by ESPN id, from
 * the nflverse game lines the QB-splits job already keeps (nfl_game_lines).
 * Which seasons count, and out of how many games, is decided by the pure
 * regularSeasons() so backups and late debuts aren't read as injuries.
 */
export async function gamesHistory(season: number): Promise<Record<string, SeasonGames[]>> {
  const { durableFeed } = await import("./lab-cache.server");
  return durableFeed<Record<string, SeasonGames[]>>(`dynasty-games:v1:${season}`, 12 * 3600_000, 14 * 24 * 3600_000, async () => {
    const conn = await db();
    const seasons = [season - 2, season - 1, season];
    const rows: { espn_id: string | null; season: number; week: number; team: string }[] = [];
    for (const yr of seasons) {
      for (let from = 0; from < 40_000; from += 1000) {
        const { data, error } = await conn.from("nfl_game_lines").select("espn_id, season, week, team").eq("season", yr).eq("postseason", false).in("position", ["QB", "RB", "WR", "TE"]).order("game_id").order("gsis_id").range(from, from + 999);
        if (error) throw new Error(error.message);
        rows.push(...((data ?? []) as typeof rows));
        if (!data || data.length < 1000) break;
      }
    }
    const teamWeeks = new Map<string, Set<number>>(); // `${season}:${team}` → weeks played
    const mine = new Map<string, Map<number, { weeks: Set<number>; team: string; last: number }>>();
    for (const r of rows) {
      const tk = `${r.season}:${r.team}`;
      (teamWeeks.get(tk) ?? teamWeeks.set(tk, new Set()).get(tk)!).add(r.week);
      if (!r.espn_id) continue;
      const bySeason = mine.get(r.espn_id) ?? mine.set(r.espn_id, new Map()).get(r.espn_id)!;
      const e = bySeason.get(r.season) ?? bySeason.set(r.season, { weeks: new Set(), team: r.team, last: 0 }).get(r.season)!;
      e.weeks.add(r.week);
      if (r.week >= e.last) { e.last = r.week; e.team = r.team; }
    }
    const out: Record<string, SeasonGames[]> = {};
    for (const [espn, bySeason] of mine) {
      const raw = seasons.map((yr) => {
        const e = bySeason.get(yr);
        const teamSet = e ? teamWeeks.get(`${yr}:${e.team}`) ?? new Set<number>() : new Set<number>();
        return { season: yr, played: e ? e.weeks.size : 0, teamGames: e ? Math.max(teamSet.size, e.weeks.size) : yr < season ? 17 : 0, debut: e ? Math.min(...e.weeks) : null, weeks: [...teamSet] };
      });
      const list = regularSeasons(raw);
      if (list.length) out[espn] = list;
    }
    return out;
  });
}

/**
 * Make sure the trade-market half is current: if the newest FantasyCalc value is
 * older than `maxAgeMs` (the nightly refresh missed), pull it now and drop the
 * board cache. Returns when the values were last updated (ISO) or null.
 */
export async function freshDynastyValues(maxAgeMs = 24 * 3600_000): Promise<string | null> {
  const conn = await db();
  const { data } = await conn.from("dynasty_values").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  const at = data?.updated_at ? String(data.updated_at) : null;
  if (at && Date.now() - Date.parse(at) < maxAgeMs) return at;
  const { refreshDynastyValues } = await import("./dynasty.server");
  const res = await refreshDynastyValues().catch(() => ({ saved: 0 }));
  if (!res.saved) return at;
  cache.clear();
  return new Date().toISOString();
}

export async function nflDynastyBoard(input: { superflex?: boolean; settings?: LeagueSettings; values?: PlayerValueInputs } = {}): Promise<DynastyRankRow[]> {
  // With a league, its lineup decides 1QB vs superflex values, so no caller can mismatch them.
  const { isSuperflexSlots } = await import("./league-settings");
  const opts = input.settings ? { ...input, superflex: isSuperflexSlots(input.settings.slots) } : input;
  const key = `nfl:${opts.superflex ? "sf" : "1qb"}:${opts.settings ? JSON.stringify([opts.settings.scoring, opts.settings.slots, opts.settings.teamCount, opts.values?.context]) : "default"}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.rows;
  const conn = await db();

  const [{ data: players }, { data: market }, adjust] = await Promise.all([
    conn
      .from("nfl_players")
      .select("id, full_name, position, nfl_team, headshot_url, age, years_exp, proj_ppr, ppr_rank, espn_id, injury_status")
      .eq("is_fantasy", true)
      .eq("is_active", true)
      .in("position", ["QB", "RB", "WR", "TE", "K", "DEF"])
      .order("proj_ppr", { ascending: false, nullsFirst: false })
      .limit(1200),
    pagedQuery(conn.from("dynasty_values").select("player_id, value, sf_value"), 3000),
    dynastyAdjustments().catch(() => ({}) as Record<string, number>),
  ]);
  const mkt = new Map<string, number>(
    ((market ?? []) as any[]).map((m) => [m.player_id, Number(opts.superflex ? m.sf_value : m.value) || 0]),
  );
  const { loadPlayerValues } = await import("./player-value.server");
  const { DEFAULT_SETTINGS } = await import("./league-settings");
  const { draftReplacementIndex } = await import("./draft-ranking");
  // The public board (no league) assumes a 12-team league; superflex adds the second QB spot.
  const base = opts.settings ?? { ...DEFAULT_SETTINGS, teamCount: 12, slots: opts.superflex ? [...DEFAULT_SETTINGS.slots, { slot: "SUPERFLEX", count: 1 }] : DEFAULT_SETTINGS.slots };
  const values = opts.values ?? await loadPlayerValues(base);
  const history = await gamesHistory(values.context.season).catch(() => ({}) as Record<string, SeasonGames[]>);
  // Waiver-level starter at each position, per game, in this league's scoring and lineup.
  const replacement = (pos: string) => (values.pool[pos]?.[draftReplacementIndex(base, pos)] ?? 0) / Math.max(1, values.context.weeksLeft);
  const rows = ((players ?? []) as any[]).map((p) => {
    const pos = norm(p.position);
    const mult = dynastyAgeMultiplier(pos, p.age, p.years_exp);
    const games = (p.espn_id && history[String(p.espn_id)]) || [];
    const avail = availability(games);
    const durability = pos === "K" || pos === "DEF" ? 1 : durabilityMultiplier(games, p.injury_status);
    const rate = Math.max(0, Number(values.healthyRate.get(p.id) ?? (values.ros.get(p.id) ?? 0) / values.context.weeksLeft));
    const played: Record<number, number> = {};
    for (const g of games) played[g.season] = g.played;
    const idle = inactivityMultiplier({ played, season: values.context.season, week: values.context.week, yearsExp: p.years_exp ?? null, position: pos });
    return {
      p,
      pos,
      mult,
      idle,
      durability,
      missed: avail.missed,
      games: avail.games,
      model: dynastyModelValue({ rate, replacement: replacement(pos), ageMult: mult, durability, position: pos }) * idle,
      market: mkt.get(p.id) ?? null,
    };
  });
  const maxModel = Math.max(1, ...rows.map((r) => r.model));
  const maxMarket = Math.max(1, ...rows.map((r) => r.market ?? 0));
  const marketOrder = rows.filter((r) => r.market != null).sort((a, b) => (b.market ?? 0) - (a.market ?? 0));
  const marketRank = new Map(marketOrder.map((r, i) => [r.p.id, i + 1]));
  const modelOrder = [...rows].sort((a, b) => b.model - a.model);
  const modelRank = new Map(modelOrder.map((r, i) => [r.p.id, i + 1]));
  const scored = rows.map((r) => {
    const m = r.model / maxModel;
    // The market already prices age; durability is applied to it too, since
    // trade values react slowly to a player who keeps missing time.
    const k = r.market != null ? (r.market / maxMarket) * (0.5 + 0.5 * r.durability) * (0.5 + 0.5 * r.idle) : null;
    const adj = adjust[r.p.id] ?? 0;
    const score = (k != null ? 0.6 * k + 0.4 * m : 0.9 * m) * (1 + adj / 100);
    return { ...r, score, adj };
  });
  const redraft = [...scored].sort((a, b) => (values.ros.get(b.p.id) ?? 0) - (values.ros.get(a.p.id) ?? 0));
  const redraftRank = new Map(redraft.map((r, i) => [r.p.id, i + 1]));
  scored.sort((a, b) => b.score - a.score);
  const out: DynastyRankRow[] = scored
    .filter((r) => r.score > 0)
    .map((r, i) => {
      const row = {
        position: r.pos, age: (r.p.age ?? null) as number | null, ageMult: Math.round(r.mult * 100) / 100, idle: r.idle,
        durability: Math.round(r.durability * 100) / 100, missed: r.missed, games: r.games,
        marketRank: marketRank.get(r.p.id) ?? null, modelRank: modelRank.get(r.p.id) ?? 999, adjust: r.adj,
      };
      return {
        id: r.p.id,
        name: r.p.full_name,
        team: (r.p.nfl_team ?? "").toUpperCase() || null,
        headshot: r.p.headshot_url ?? null,
        redraftRank: redraftRank.get(r.p.id) ?? 999,
        rookie: Number(r.p.years_exp ?? 1) === 0,
        dynastyRank: i + 1,
        score: Math.round(r.score * 1000) / 10,
        market: r.market,
        model: Math.round(r.model * 10) / 10,
        ...row,
        notes: dynastyNotes(row),
      };
    });
  cache.set(key, { at: Date.now(), rows: out });
  return out;
}

export async function nbaDynastyBoard(): Promise<DynastyRankRow[]> {
  const hit = cache.get("nba");
  if (hit && Date.now() - hit.at < TTL) return hit.rows;
  const { loadPool } = await import("./hoops.server");
  const { FANTASY_SPORTS } = await import("./fantasy-sports");
  const pool = await loadPool(await db(), FANTASY_SPORTS.nba.defaultPoints);
  const scored = pool
    .map((p) => {
      const mult = dynastyAgeMultiplier(nbaCurveKey(p.positions), p.age, p.experience);
      return { p, mult, score: p.proj * mult };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
  const max = Math.max(1, scored[0]?.score ?? 1);
  const out: DynastyRankRow[] = scored.slice(0, 400).map((r, i) => ({
    id: r.p.id,
    name: r.p.name,
    position: r.p.positions.join("/"),
    team: r.p.team,
    age: r.p.age,
    headshot: r.p.headshot,
    redraftRank: r.p.rank,
    dynastyRank: i + 1,
    score: Math.round((r.score / max) * 1000) / 10,
    market: null,
    model: Math.round(r.score * 10) / 10,
    ageMult: Math.round(r.mult * 100) / 100,
  }));
  cache.set("nba", { at: Date.now(), rows: out });
  return out;
}

/** Per-player dynasty multiplier for value math in dynasty leagues (football). */
export async function nflDynastyMultipliers(superflex: boolean) {
  const rows = await nflDynastyBoard({ superflex });
  const byPos = new Map<string, DynastyRankRow[]>();
  for (const r of rows) (byPos.get(r.position) ?? byPos.set(r.position, []).get(r.position)!).push(r);
  // Compare each player's dynasty standing to his redraft standing within the
  // position and turn the gap into a value multiplier (0.35x – 1.9x).
  const out = new Map<string, number>();
  for (const list of byPos.values()) {
    const redraftOrder = [...list].sort((a, b) => a.redraftRank - b.redraftRank);
    const rRank = new Map(redraftOrder.map((r, i) => [r.id, i + 1]));
    list.forEach((r, i) => {
      const d = i + 1;
      const rr = rRank.get(r.id) ?? d;
      const ratio = Math.pow((rr + 4) / (d + 4), 0.6);
      out.set(r.id, Math.min(1.9, Math.max(0.35, ratio)));
    });
  }
  return out;
}

export async function isDynastyLeague(leagueId: string) {
  const conn = await db();
  const { data } = await conn.from("leagues").select("league_format").eq("id", leagueId).maybeSingle();
  return data?.league_format === "dynasty";
}

/** Hockey / baseball dynasty board: production carried forward on a simple age curve. */
export async function dailyDynastyBoard(sport: "nhl" | "mlb" | "ncaaf"): Promise<DynastyRankRow[]> {
  const hit = cache.get(sport);
  if (hit && Date.now() - hit.at < TTL) return hit.rows;
  const { loadPool, dynastyScore } = await import("./hoops.server");
  const { FANTASY_SPORTS } = await import("./fantasy-sports");
  const pool = await loadPool(await db(), FANTASY_SPORTS[sport].defaultPoints, sport);
  const scored = pool
    .map((p) => ({ p, score: dynastyScore(p), mult: p.proj > 0 ? dynastyScore(p) / p.proj : 1 }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
  const max = Math.max(1, scored[0]?.score ?? 1);
  const out: DynastyRankRow[] = scored.slice(0, 400).map((r, i) => ({
    id: r.p.id,
    name: r.p.name,
    position: r.p.positions.join("/"),
    team: r.p.team,
    age: r.p.age,
    headshot: r.p.headshot,
    redraftRank: r.p.rank,
    dynastyRank: i + 1,
    score: Math.round((r.score / max) * 1000) / 10,
    market: null,
    model: Math.round(r.score * 10) / 10,
    ageMult: Math.round(r.mult * 100) / 100,
  }));
  cache.set(sport, { at: Date.now(), rows: out });
  return out;
}
