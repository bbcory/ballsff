/**
 * Basketball daily projection engine.
 *
 * For every player with a game on a given Eastern day we project a full stat
 * line from: projected minutes (season + recent form, injuries, rest),
 * per-minute production (season rates blended with the last ~10 games),
 * opponent defense vs the player's position group, game pace, home/away,
 * usage bumps when rotation teammates are out, and a per-position calibration
 * that learns from how completed days actually graded.
 */
import { FANTASY_SPORTS, fantasyPoints, type StatLine } from "./fantasy-sports";
import { projectLine } from "./hoops-model";
import { easternDayKey, shiftDate } from "./sports-config";

type Db = { from: (t: string) => any };
const W = FANTASY_SPORTS.nba.defaultPoints as Record<string, number>;
const RATE_KEYS = ["pts", "reb", "ast", "stl", "blk", "tpm", "to", "fgm", "fga", "ftm", "fta"] as const;

async function db(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Db;
}

async function paged<T>(build: (from: number, to: number) => any): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 100_000; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Defense-vs-position group from true eligibility: any C → C, guards-only → G, otherwise F. */
export function posGroup(positions: string[] | null | undefined): "G" | "F" | "C" {
  const p = positions ?? [];
  if (p.includes("C")) return "C";
  if (p.length && p.every((x) => x === "PG" || x === "SG")) return "G";
  return p.length ? "F" : "F";
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function injuryFactor(s: string | null): { mult: number; label: string | null } {
  const t = (s ?? "").toLowerCase();
  if (!t || /active/.test(t)) return { mult: 1, label: null };
  if (/out|injured reserve|suspend/.test(t)) return { mult: 0, label: "Out" };
  // Doubtful counts as Out for the games it covers (today and tomorrow): no projection, and his minutes go to teammates.
  if (/doubt/.test(t)) return { mult: 0, label: "Doubtful" };
  if (/quest|game.?time/.test(t)) return { mult: 0.85, label: "Questionable" };
  if (/day/.test(t)) return { mult: 0.9, label: "Day-to-day" };
  return { mult: 0.9, label: s };
}

interface Log { player_id: string; game_date: string; team_code: string; opp_code: string; stats: StatLine }

export interface ProjFactors {
  minutes: number;
  form: number;
  matchup: number;
  pace: number;
  rest: number;
  home: number;
  usage: number;
  injury: number;
  calib: number;
  injuryLabel: string | null;
  b2b: boolean;
  sample: number;
}

/** Build projections for today plus the next `daysAhead` days. */
export async function buildNbaDailyProjections(daysAhead = 6) {
  const conn = await db();
  const today = easternDayKey();
  const days = Array.from({ length: daysAhead + 1 }, (_, i) => shiftDate(today, i));
  const [players, games, logs, params] = await Promise.all([
    paged<any>((f, t) => conn.from("fantasy_players").select("id,team_code,positions,injury_status,season_avg,games_played,intel").eq("sport", "nba").eq("active", true).range(f, t)),
    paged<any>((f, t) => conn.from("hoops_game_times").select("game_id,game_date,starts_at,home_code,away_code").gte("game_date", shiftDate(today, -1)).lte("game_date", days[days.length - 1]).range(f, t)),
    paged<Log>((f, t) => conn.from("fantasy_player_games").select("player_id,game_date,team_code,opp_code,stats").eq("sport", "nba").eq("final", true).gte("game_date", shiftDate(today, -60)).range(f, t)),
    conn.from("nba_projection_params").select("pos_group,calib"),
  ]);
  const calib = new Map<string, number>((params.data ?? []).map((r: any) => [r.pos_group, Number(r.calib) || 1]));
  const posOf = new Map<string, "G" | "F" | "C">(players.map((p) => [p.id, posGroup(p.positions)]));

  // ---- Player logs, newest first.
  const byPlayer = new Map<string, Log[]>();
  for (const l of logs) if ((l.stats?.["min"] ?? 0) > 0) (byPlayer.get(l.player_id) ?? byPlayer.set(l.player_id, []).get(l.player_id)!).push(l);
  for (const list of byPlayer.values()) list.sort((a, b) => (a.game_date < b.game_date ? 1 : -1));

  // ---- Opponent defense by position group (fantasy points allowed per 36 vs league).
  const allowed = new Map<string, { fp: number; min: number }>();
  const league = { G: { fp: 0, min: 0 }, F: { fp: 0, min: 0 }, C: { fp: 0, min: 0 } };
  // ---- Pace: possessions-ish per team game.
  const teamGame = new Map<string, { poss: number }>();
  for (const l of logs) {
    const g = posOf.get(l.player_id) ?? "F";
    const fp = fantasyPoints(l.stats, W), min = l.stats["min"] ?? 0;
    const k = `${l.opp_code}|${g}`;
    const a = allowed.get(k) ?? allowed.set(k, { fp: 0, min: 0 }).get(k)!;
    a.fp += fp; a.min += min;
    league[g].fp += fp; league[g].min += min;
    const tk = `${l.team_code}|${l.game_date}`;
    const t = teamGame.get(tk) ?? teamGame.set(tk, { poss: 0 }).get(tk)!;
    t.poss += (l.stats["fga"] ?? 0) + 0.44 * (l.stats["fta"] ?? 0) + (l.stats["to"] ?? 0);
  }
  const paceBy = new Map<string, { sum: number; n: number }>();
  for (const [k, v] of teamGame) {
    const team = k.split("|")[0]!;
    const p = paceBy.get(team) ?? paceBy.set(team, { sum: 0, n: 0 }).get(team)!;
    p.sum += v.poss; p.n++;
  }
  const leaguePace = [...paceBy.values()].reduce((s, v) => s + v.sum, 0) / Math.max(1, [...paceBy.values()].reduce((s, v) => s + v.n, 0));
  const pace = (team: string) => {
    const p = paceBy.get(team);
    if (!p || !leaguePace) return 1;
    const shrink = p.n / (p.n + 8);
    return 1 + (p.sum / p.n / leaguePace - 1) * shrink;
  };
  const matchup = (opp: string, g: "G" | "F" | "C") => {
    const a = allowed.get(`${opp}|${g}`);
    const lg = league[g];
    if (!a || !lg.min || a.min < 60) return 1;
    const rel = (a.fp / a.min) / (lg.fp / lg.min);
    const shrink = a.min / (a.min + 600);
    return clamp(1 + (rel - 1) * shrink, 0.88, 1.12);
  };

  // ---- Who played yesterday (back-to-backs) and last game date per team.
  const teamDates = new Map<string, Set<string>>();
  for (const g of games) for (const c of [g.home_code, g.away_code]) (teamDates.get(c) ?? teamDates.set(c, new Set()).get(c)!).add(g.game_date);
  for (const l of logs) (teamDates.get(l.team_code) ?? teamDates.set(l.team_code, new Set()).get(l.team_code)!).add(l.game_date);

  // ---- Base projection per player (independent of the game).
  const base = new Map<string, { min: number; rates: StatLine; form: number; sd: number; sample: number }>();
  for (const p of players) {
    // Season baseline: ESPN's season projection blended with this season's
    // averages by games played (hoops-model), so early-season lines don't
    // hang on a handful of games or last year's role.
    const intel = (p.intel ?? {}) as { proj?: StatLine | null; season?: { avg: StatLine; gp: number } | null };
    const feedSeason = (p.season_avg ?? {}) as StatLine;
    const seasonIn = intel.season?.gp ? intel.season : (feedSeason["min"] ?? 0) > 0 && (p.games_played ?? 0) > 0 ? { avg: feedSeason, gp: p.games_played as number } : null;
    const baseline = projectLine({ prior: intel.proj ?? null, season: seasonIn, recent: [] });
    const season = baseline.basis === "none" ? feedSeason : baseline.line;
    const sMin = season["min"] ?? 0;
    const recent = (byPlayer.get(p.id) ?? []).slice(0, 10);
    let rw = 0, rMin = 0;
    const rTot: StatLine = {};
    recent.forEach((l, i) => {
      const w = Math.pow(0.85, i);
      rw += w; rMin += w * (l.stats["min"] ?? 0);
      for (const k of RATE_KEYS) rTot[k] = (rTot[k] ?? 0) + w * (l.stats[k] ?? 0);
    });
    if (!sMin && !recent.length) continue;
    const recMin = rw ? rMin / rw : 0;
    const recentWeight = recent.length ? clamp(recent.length / (recent.length + 4), 0, 0.7) * (sMin ? 1 : 1 / 0.7) : 0;
    const wr = clamp(recentWeight, 0, 1);
    const min = sMin * (1 - wr) + recMin * wr;
    const rates: StatLine = {};
    for (const k of RATE_KEYS) {
      const sRate = sMin ? (season[k] ?? 0) / sMin : 0;
      const rRate = rMin ? (rTot[k] ?? 0) / rMin : 0;
      const rateW = recent.length ? clamp(rMin / (rMin + 180), 0, 0.6) * (sMin ? 1 : 1 / 0.6) : 0;
      rates[k] = sRate * (1 - clamp(rateW, 0, 1)) + rRate * clamp(rateW, 0, 1);
    }
    const seasonFp = sMin ? fantasyPoints(season, W) : 0;
    const recFp = recent.length ? recent.reduce((s, l) => s + fantasyPoints(l.stats, W), 0) / recent.length : seasonFp;
    const form = seasonFp ? clamp(recFp / seasonFp, 0.5, 1.8) : 1;
    const fps = recent.map((l) => fantasyPoints(l.stats, W));
    const mean = fps.length ? fps.reduce((a, b) => a + b, 0) / fps.length : 0;
    const sd = fps.length >= 4 ? Math.sqrt(fps.reduce((s, x) => s + (x - mean) ** 2, 0) / fps.length) : 0;
    base.set(p.id, { min, rates, form, sd, sample: recent.length });
  }

  // ---- Missing rotation minutes per team (teammates out) → usage bump.
  const missingMin = new Map<string, number>();
  for (const p of players) {
    const b = base.get(p.id);
    if (!b || !p.team_code) continue;
    if (injuryFactor(p.injury_status).mult === 0 && b.min >= 20) missingMin.set(p.team_code, (missingMin.get(p.team_code) ?? 0) + b.min);
  }

  const rows: any[] = [];
  for (const day of days) {
    const slate = games.filter((g) => g.game_date === day);
    if (!slate.length) continue;
    const opp = new Map<string, { opp: string; home: boolean; game: any }>();
    for (const g of slate) {
      opp.set(g.home_code, { opp: g.away_code, home: true, game: g });
      opp.set(g.away_code, { opp: g.home_code, home: false, game: g });
    }
    for (const p of players) {
      const g = p.team_code ? opp.get(p.team_code) : undefined;
      const b = base.get(p.id);
      if (!g || !b) continue;
      const inj = injuryFactor(day === today || day === shiftDate(today, 1) ? p.injury_status : /out|suspend/i.test(p.injury_status ?? "") ? p.injury_status : null);
      if (inj.mult === 0) continue;
      const group = posOf.get(p.id) ?? "F";
      const dates = teamDates.get(p.team_code) ?? new Set();
      const b2b = dates.has(shiftDate(day, -1));
      const rested = !b2b && !dates.has(shiftDate(day, -2)) && !dates.has(shiftDate(day, -3));
      const rest = b2b ? (b.min >= 32 ? 0.93 : 0.96) : rested ? 1.02 : 1;
      const home = g.home ? 1.015 : 0.985;
      const pf = Math.sqrt(pace(p.team_code) * pace(g.opp));
      const mu = matchup(g.opp, group);
      const miss = missingMin.get(p.team_code) ?? 0;
      const usage = b.min >= 12 ? 1 + clamp(miss / 48, 0, 1) * 0.08 : 1;
      const minBump = b.min >= 12 && b.min < 34 ? clamp(miss / 48, 0, 1) * 3 : 0;
      const cal = calib.get(group) ?? 1;
      const minutes = clamp((b.min + minBump) * rest * inj.mult, 0, 42);
      const stats: StatLine = { min: Math.round(minutes * 10) / 10 };
      for (const k of RATE_KEYS) {
        let v = b.rates[k]! * minutes * pf * home;
        if (k === "pts" || k === "ast" || k === "fga" || k === "fgm" || k === "tpm" || k === "fta" || k === "ftm") v *= usage;
        if (k !== "to") v *= mu;
        stats[k] = Math.round(v * cal * 100) / 100;
      }
      const fpts = Math.round(fantasyPoints(stats, W) * 10) / 10;
      const sd = b.sd || fpts * 0.3;
      const factors: ProjFactors = {
        minutes: stats["min"]!,
        form: Math.round(b.form * 100) / 100,
        matchup: Math.round(mu * 1000) / 1000,
        pace: Math.round(pf * 1000) / 1000,
        rest,
        home,
        usage: Math.round(usage * 1000) / 1000,
        injury: inj.mult,
        calib: Math.round(cal * 1000) / 1000,
        injuryLabel: inj.label,
        b2b,
        sample: b.sample,
      };
      rows.push({
        game_date: day,
        player_id: p.id,
        game_id: g.game.game_id,
        team_code: p.team_code,
        opp_code: g.opp,
        home: g.home,
        starts_at: g.game.starts_at,
        stats,
        fpts,
        floor: Math.max(0, Math.round((fpts - sd) * 10) / 10),
        ceiling: Math.round((fpts + sd * 1.1) * 10) / 10,
        factors,
        updated_at: new Date().toISOString(),
      });
    }
  }
  // Don't rewrite projections for games that already tipped (keeps grading honest).
  const now = Date.now();
  const fresh = rows.filter((r) => !r.starts_at || Date.parse(r.starts_at) > now);
  for (let i = 0; i < fresh.length; i += 500) {
    const { error } = await conn.from("nba_daily_projections").upsert(fresh.slice(i, i + 500), { onConflict: "game_date,player_id" });
    if (error) throw new Error(error.message);
  }
  return { days: days.length, projected: fresh.length };
}

/** Grade finished days against box scores and nudge each position's calibration. */
export async function gradeNbaProjections() {
  const conn = await db();
  const today = easternDayKey();
  const { data: graded } = await conn.from("nba_projection_grades").select("game_date").gte("game_date", shiftDate(today, -10));
  const done = new Set((graded ?? []).map((r: any) => r.game_date));
  const out: any[] = [];
  for (let i = 1; i <= 7; i++) {
    const day = shiftDate(today, -i);
    if (done.has(day)) continue;
    const { data: games } = await conn.from("hoops_game_times").select("state").eq("game_date", day);
    if (!games?.length || games.some((g: any) => g.state !== "post")) continue;
    const [projs, actual, players] = await Promise.all([
      paged<any>((f, t) => conn.from("nba_daily_projections").select("player_id,fpts").eq("game_date", day).range(f, t)),
      paged<any>((f, t) => conn.from("fantasy_player_games").select("player_id,stats").eq("sport", "nba").eq("game_date", day).range(f, t)),
      paged<any>((f, t) => conn.from("fantasy_players").select("id,positions,season_avg").eq("sport", "nba").range(f, t)),
    ]);
    if (!projs.length) continue;
    const act = new Map(actual.map((a) => [a.player_id, fantasyPoints(a.stats, W)]));
    const meta = new Map(players.map((p) => [p.id, p]));
    let err = 0, bias = 0, baseErr = 0, n = 0;
    const byPos: Record<string, { n: number; err: number; proj: number; act: number }> = {};
    for (const p of projs) {
      if (Number(p.fpts) < 8) continue; // judge on real rotation players only
      const a = act.get(p.player_id) ?? 0;
      const proj = Number(p.fpts);
      const m = meta.get(p.player_id);
      const seasonFp = m?.season_avg ? fantasyPoints(m.season_avg, W) : proj;
      const g = posGroup(m?.positions);
      err += Math.abs(proj - a); bias += proj - a; baseErr += Math.abs(seasonFp - a); n++;
      const bp = byPos[g] ?? (byPos[g] = { n: 0, err: 0, proj: 0, act: 0 });
      bp.n++; bp.err += Math.abs(proj - a); bp.proj += proj; bp.act += a;
    }
    if (!n) continue;
    const posOut: Record<string, { n: number; mae: number; ratio: number }> = {};
    for (const [g, v] of Object.entries(byPos)) posOut[g] = { n: v.n, mae: Math.round((v.err / v.n) * 100) / 100, ratio: Math.round((v.act / Math.max(1, v.proj)) * 1000) / 1000 };
    await conn.from("nba_projection_grades").upsert({ game_date: day, players: n, mae: Math.round((err / n) * 100) / 100, bias: Math.round((bias / n) * 100) / 100, baseline_mae: Math.round((baseErr / n) * 100) / 100, by_pos: posOut }, { onConflict: "game_date" });
    // Learn: move each position's calibration a little toward what actually happened.
    const { data: cur } = await conn.from("nba_projection_params").select("*");
    for (const [g, v] of Object.entries(posOut)) {
      if (v.n < 10) continue;
      const row = (cur ?? []).find((r: any) => r.pos_group === g);
      const old = Number(row?.calib ?? 1);
      const next = clamp(old * (1 + (clamp(v.ratio, 0.8, 1.2) - 1) * 0.15), 0.9, 1.1);
      await conn.from("nba_projection_params").upsert({ pos_group: g, calib: Math.round(next * 10000) / 10000, samples: (row?.samples ?? 0) + v.n, updated_at: new Date().toISOString() }, { onConflict: "pos_group" });
    }
    out.push({ day, n, mae: err / n });
  }
  return out;
}

/** Projections for a set of days, keyed `${day}|${playerId}`. */
export async function dailyProjections(conn: Db, days: string[], playerIds?: string[]) {
  const map = new Map<string, { stats: StatLine; fpts: number; floor: number; ceiling: number; factors: ProjFactors; opp: string; home: boolean; starts: string | null }>();
  if (!days.length) return map;
  const rows = await paged<any>((f, t) => {
    let q = conn.from("nba_daily_projections").select("game_date,player_id,stats,fpts,floor,ceiling,factors,opp_code,home,starts_at").in("game_date", days);
    if (playerIds) q = q.in("player_id", playerIds.length ? playerIds : ["-"]);
    return q.range(f, t);
  });
  for (const r of rows) map.set(`${r.game_date}|${r.player_id}`, { stats: r.stats, fpts: Number(r.fpts), floor: Number(r.floor), ceiling: Number(r.ceiling), factors: r.factors, opp: r.opp_code, home: r.home, starts: r.starts_at });
  return map;
}
