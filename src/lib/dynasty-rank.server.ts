/**
 * Dynasty rankings for football and basketball.
 *
 * Football blends two opinions:
 *   - FantasyCalc dynasty values (crowd-sourced from real dynasty trades) — 60%
 *   - our own model: rest-of-season projection carried over five seasons on
 *     the position's age curve — 40%
 * Basketball has no trusted public dynasty feed, so it is our model only:
 * projected per-game fantasy value on the NBA age curve.
 */
import { dynastyAgeMultiplier, nbaCurveKey, type DynastyRankRow } from "./dynasty-rank";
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

export async function nflDynastyBoard(opts: { superflex?: boolean; settings?: LeagueSettings; values?: PlayerValueInputs } = {}): Promise<DynastyRankRow[]> {
  const key = `nfl:${opts.superflex ? "sf" : "1qb"}:${opts.settings ? JSON.stringify([opts.settings.scoring, opts.settings.slots, opts.values?.context]) : "default"}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.rows;
  const conn = await db();

  const [{ data: players }, { data: market }] = await Promise.all([
    conn
      .from("nfl_players")
      .select("id, full_name, position, nfl_team, headshot_url, age, years_exp, proj_ppr, ppr_rank")
      .eq("is_fantasy", true)
      .eq("is_active", true)
      .in("position", ["QB", "RB", "WR", "TE", "K", "DEF"])
      .order("proj_ppr", { ascending: false, nullsFirst: false })
      .limit(1200),
    conn.from("dynasty_values").select("player_id, value, sf_value").limit(3000),
  ]);
  const mkt = new Map<string, number>(
    ((market ?? []) as any[]).map((m) => [m.player_id, Number(opts.superflex ? m.sf_value : m.value) || 0]),
  );
  const { loadPlayerValues } = await import("./player-value.server");
  const { DEFAULT_SETTINGS } = await import("./league-settings");
  const values = opts.values ?? await loadPlayerValues(opts.settings ?? DEFAULT_SETTINGS);
  const rows = ((players ?? []) as any[]).map((p) => {
    const pos = norm(p.position);
    const mult = dynastyAgeMultiplier(pos, p.age, p.years_exp);
    // Kickers and defenses are streamed in dynasty; their long-term value is small.
    const posDiscount = pos === "K" || pos === "DEF" ? 0.25 : pos === "QB" && !opts.superflex ? 0.8 : 1;
    return {
      p,
      pos,
      mult,
      model: Math.max(0, Number(values.healthyRate.get(p.id) ?? (values.ros.get(p.id) ?? 0) / values.context.weeksLeft)) * mult * posDiscount,
      market: mkt.get(p.id) ?? null,
    };
  });
  const maxModel = Math.max(1, ...rows.map((r) => r.model));
  const maxMarket = Math.max(1, ...rows.map((r) => r.market ?? 0));
  const scored = rows.map((r) => {
    const m = r.model / maxModel;
    const k = r.market != null ? r.market / maxMarket : null;
    const score = k != null ? 0.6 * k + 0.4 * m : 0.9 * m;
    return { ...r, score };
  });
  const redraft = [...scored].sort((a, b) => (values.ros.get(b.p.id) ?? 0) - (values.ros.get(a.p.id) ?? 0));
  const redraftRank = new Map(redraft.map((r, i) => [r.p.id, i + 1]));
  scored.sort((a, b) => b.score - a.score);
  const out: DynastyRankRow[] = scored
    .filter((r) => r.score > 0)
    .map((r, i) => ({
      id: r.p.id,
      name: r.p.full_name,
      position: r.pos,
      team: (r.p.nfl_team ?? "").toUpperCase() || null,
      age: r.p.age ?? null,
      headshot: r.p.headshot_url ?? null,
      redraftRank: redraftRank.get(r.p.id) ?? 999,
      dynastyRank: i + 1,
      score: Math.round(r.score * 1000) / 10,
      market: r.market,
      model: Math.round(r.model * 10) / 10,
      ageMult: Math.round(r.mult * 100) / 100,
    }));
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
