/**
 * Lab boards: client-safe math for the extra Lab tools. Inputs are the public
 * pool plus raw usage/schedule facts from getLabIntel. Missing data stays
 * null so the UI shows a dash — nothing is invented.
 */
import { faabRange, isOut, round1, type LabPlayer } from "./lab";

export interface UsageWeek {
  w: number;
  tgt: number | null;
  tgtShare: number | null;
  air: number | null;
  car: number;
  carShare: number | null;
  ppr: number;
}

export interface LabIntel {
  season: number;
  week: number;
  /** Latest week with usage data. */
  lastWeek: number | null;
  usage: Record<string, UsageWeek[]>;
  /** PPR points allowed per game by defense/position. */
  allowed: { team: string; pos: string; season: number | null; last3: number | null; games: number }[];
  /** Full-season schedule (weeks we know). */
  games: { week: number; home: string; away: string }[];
  odds: { home: string; away: string; total: number | null; spreadHome: number | null; impliedHome: number | null; impliedAway: number | null }[];
  weather: { home: string; windMph: number | null; precipPct: number | null; tempF: number | null; dome: boolean }[];
  /** Roster % across outside leagues (0–100) by pool id. */
  rostered: Record<string, number>;
  /** Start % across outside leagues (0–100) by pool id, when the feed has it. */
  started?: Record<string, number>;
  /** Snap %, red-zone and goal-line touches by week, by pool id (nflverse). */
  extra?: Record<string, { snap: Record<string, number>; rz: Record<string, number>; gl: Record<string, number> }>;
  /** Last week's rest-of-season rank by pool id. */
  rosPrev: Record<string, number>;
}

export const SKILL = ["QB", "RB", "WR", "TE"] as const;
export const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const pct = (v: number | null) => (v === null ? null : Math.round(v * 1000) / 10);

function recent(u: UsageWeek[] | undefined, n: number) {
  return [...(u ?? [])].sort((a, b) => b.w - a.w).slice(0, n);
}

/* --------------------------------- Usage --------------------------------- */

export interface UsageSummary { tgtShare: number | null; carShare: number | null; air: number | null; tgt: number | null; car: number | null; last3Ppr: number | null }

/** Last-3-week usage, shares as percents. */
export function usageSummary(u: UsageWeek[] | undefined): UsageSummary {
  const r = recent(u, 3);
  if (!r.length) return { tgtShare: null, carShare: null, air: null, tgt: null, car: null, last3Ppr: null };
  const nums = (f: (x: UsageWeek) => number | null) => r.map(f).filter((v): v is number => v !== null);
  return {
    tgtShare: pct(avg(nums((x) => x.tgtShare))),
    carShare: pct(avg(nums((x) => x.carShare))),
    air: pct(avg(nums((x) => x.air))),
    tgt: round1(avg(nums((x) => x.tgt)) ?? 0),
    car: round1(avg(r.map((x) => x.car)) ?? 0),
    last3Ppr: round1(avg(r.map((x) => x.ppr)) ?? 0),
  };
}

/** Matchup rank 1 (easiest) – 32 for an opponent at a position, from points allowed. */
export function matchupRanks(intel: LabIntel | null) {
  const out = new Map<string, number>();
  if (!intel) return out;
  for (const pos of SKILL) {
    const list = intel.allowed.filter((a) => a.pos === pos && a.season !== null).sort((a, b) => b.season! - a.season!);
    list.forEach((a, i) => out.set(`${a.team}|${pos}`, i + 1));
  }
  return out;
}

/** One-sentence start/sit reason. */
export function startReason(p: LabPlayer, u: UsageSummary, mRank: number | null) {
  if (p.week === 0) return isOut(p.injury) ? `${p.name} is ruled out.` : `${p.team} is on bye.`;
  const bits: string[] = [];
  if (mRank !== null) bits.push(mRank <= 8 ? `soft matchup (${ord(mRank)} easiest vs ${p.pos})` : mRank >= 25 ? `tough matchup (${ord(mRank)} vs ${p.pos})` : `neutral matchup`);
  if (p.pos === "RB" && u.carShare !== null) bits.push(`${Math.round(u.carShare)}% of carries lately`);
  else if (u.tgtShare !== null && p.pos !== "QB") bits.push(`${Math.round(u.tgtShare)}% target share lately`);
  if (p.trend >= 1.5) bits.push("projection rising");
  if (p.trend <= -1.5) bits.push("projection slipping");
  return bits.length ? `${cap(bits.join(", "))}.` : `Projected for ${p.week}.`;
}

/* -------------------------------- Handcuffs -------------------------------- */

export interface Handcuff {
  starter: LabPlayer;
  backup: LabPlayer;
  third: LabPlayer | null;
  backupShare: number | null;
  backupTgt: number | null;
  /** Projected weekly points for the backup if the starter misses time. */
  ifOut: number;
  risk: string | null;
  reason: string;
}

export function handcuffBoard(players: LabPlayer[], intel: LabIntel | null): Handcuff[] {
  const byTeam = new Map<string, LabPlayer[]>();
  for (const p of players) if (p.pos === "RB" && p.team) (byTeam.get(p.team) ?? byTeam.set(p.team, []).get(p.team)!).push(p);
  const out: Handcuff[] = [];
  for (const [, rbs] of byTeam) {
    const withU = rbs.map((p) => ({ p, u: usageSummary(intel?.usage[p.id]) }));
    withU.sort((a, b) => (b.u.carShare ?? -1) - (a.u.carShare ?? -1) || b.p.perWeek - a.p.perWeek);
    // Starter = best weekly value among the top two in carries.
    const top2 = withU.slice(0, 2).sort((a, b) => b.p.perWeek - a.p.perWeek);
    const starter = top2[0];
    const rest = withU.filter((x) => x !== starter);
    const backup = rest[0];
    if (!starter || !backup) continue;
    const third = rest[1] && (rest[1].u.carShare ?? 0) >= 12 ? rest[1] : null;
    const b = backup.u.carShare ?? 0, t = third?.u.carShare ?? 0;
    const inherit = b + t > 0 ? b / (b + t) : 0.7;
    const ifOut = round1(backup.p.perWeek + starter.p.perWeek * 0.6 * inherit);
    const reason = backup.u.carShare !== null && backup.u.carShare >= 25
      ? `Already taking ${Math.round(backup.u.carShare)}% of the carries.`
      : backup.u.tgt !== null && backup.u.tgt >= 3
        ? `Pass-down role: about ${backup.u.tgt} targets a game.`
        : third
          ? `Would likely split work with ${third.p.name}.`
          : `Clear next man up behind ${starter.p.name}.`;
    out.push({
      starter: starter.p, backup: backup.p, third: third?.p ?? null,
      backupShare: backup.u.carShare, backupTgt: backup.u.tgt, ifOut,
      risk: starter.p.injury ? `${starter.p.name}: ${starter.p.injury}` : null,
      reason,
    });
  }
  return out.sort((a, b) => b.ifOut - a.ifOut);
}

/* ------------------------------- Waiver risers ------------------------------- */

export interface Riser { player: LabPlayer; kind: "targets" | "carries"; before: number; now: number; jump: number; faab: { low: number; high: number } }

/** Share jump last week vs the prior three, in percentage points. */
export function waiverRisers(free: LabPlayer[], intel: LabIntel | null, budget = 100, weeksLeft = 10): Riser[] {
  if (!intel?.lastWeek) return [];
  const out: Riser[] = [];
  for (const p of free) {
    if (!["RB", "WR", "TE"].includes(p.pos) || isOut(p.injury)) continue;
    const u = intel.usage[p.id];
    const last = u?.find((x) => x.w === intel.lastWeek);
    if (!last) continue;
    const prior = recent(u!.filter((x) => x.w < intel.lastWeek!), 3);
    if (!prior.length) continue;
    const pick = (f: (x: UsageWeek) => number | null) => {
      const nowV = f(last);
      const before = avg(prior.map(f).filter((v): v is number => v !== null));
      return nowV === null || before === null ? null : { now: nowV * 100, before: before * 100 };
    };
    const t = pick((x) => x.tgtShare), c = pick((x) => x.carShare);
    const tj = t ? t.now - t.before : -Infinity, cj = c ? c.now - c.before : -Infinity;
    const best = cj > tj ? { kind: "carries" as const, ...c!, jump: cj } : t ? { kind: "targets" as const, ...t, jump: tj } : null;
    if (!best || best.jump < 5) continue;
    out.push({ player: p, kind: best.kind, before: round1(best.before), now: round1(best.now), jump: round1(best.jump), faab: faabRange(Math.max(1, p.vor + best.jump / 5), budget, weeksLeft) });
  }
  return out.sort((a, b) => b.jump - a.jump).slice(0, 30);
}

/* ------------------------------ Range / Boom-bust ------------------------------ */

export interface Range { floor: number | null; median: number; ceiling: number | null }

export function outcomeRange(p: LabPlayer): Range {
  if (p.week <= 0 || p.ppg <= 0 || p.games < 2) return { floor: null, median: p.week, ceiling: null };
  return { floor: round1(p.week * Math.min(1, p.floor / p.ppg)), median: p.week, ceiling: round1(p.week * Math.max(1, p.ceiling / p.ppg)) };
}

/** Coefficient of variation over the last 4 games (lower = steadier). */
export function volatility(u: UsageWeek[] | undefined) {
  const r = recent(u, 4).map((x) => x.ppr);
  if (r.length < 3) return null;
  const m = avg(r)!;
  if (m < 3) return null;
  const sd = Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / r.length);
  return { mean: round1(m), sd: round1(sd), cv: round1(sd / m), games: r };
}

/* ------------------------------ Points allowed ------------------------------ */

export function pointsAllowedBoard(intel: LabIntel | null, pos: string, window: "season" | "last3") {
  return (intel?.allowed ?? []).filter((a) => a.pos === pos && a[window] !== null).sort((a, b) => b[window]! - a[window]!);
}

/* ------------------------------ Implied totals ------------------------------ */

export interface TeamTotal { team: string; opp: string; implied: number; total: number | null; spread: number | null; stack: string | null }

export function impliedTotals(intel: LabIntel | null, players: LabPlayer[]): TeamTotal[] {
  const rows: TeamTotal[] = [];
  for (const o of intel?.odds ?? []) {
    if (o.impliedHome !== null) rows.push({ team: o.home, opp: o.away, implied: round1(o.impliedHome), total: o.total, spread: o.spreadHome, stack: null });
    if (o.impliedAway !== null) rows.push({ team: o.away, opp: o.home, implied: round1(o.impliedAway), total: o.total, spread: o.spreadHome === null ? null : -o.spreadHome, stack: null });
  }
  rows.sort((a, b) => b.implied - a.implied);
  for (const r of rows.slice(0, 5)) {
    const team = players.filter((p) => p.team === r.team && p.week > 0);
    const qb = team.filter((p) => p.pos === "QB").sort((a, b) => b.week - a.week)[0];
    const pass = team.filter((p) => p.pos === "WR" || p.pos === "TE").sort((a, b) => b.week - a.week)[0];
    if (qb && pass && r.implied >= 26) r.stack = `${qb.name} + ${pass.name}`;
  }
  return rows;
}

/* --------------------------------- ROS ranks --------------------------------- */

export function rosRanks(players: LabPlayer[]) {
  const sorted = [...players].filter((p) => p.pos !== "K" && p.pos !== "DEF").sort((a, b) => b.ros - a.ros || b.value - a.value);
  return sorted.map((p, i) => ({ player: p, rank: i + 1 }));
}

/* ------------------------------- Trade targets ------------------------------- */

export interface TradeTarget { player: LabPlayer; why: string; recent: number | null; shareNow: number | null; shareBefore: number | null }

export function tradeTargets(players: LabPlayer[], intel: LabIntel | null) {
  const buy: TradeTarget[] = [], sell: TradeTarget[] = [];
  if (!intel?.lastWeek) return { buy, sell };
  for (const p of players) {
    if (!["RB", "WR", "TE"].includes(p.pos) || isOut(p.injury) || p.perWeek < 7) continue;
    const r = recent(intel.usage[p.id], 5);
    if (r.length < 4) continue;
    const share = (x: UsageWeek) => (p.pos === "RB" ? Math.max(x.carShare ?? 0, x.tgtShare ?? 0) : x.tgtShare ?? 0);
    const now = avg(r.slice(0, 2).map(share))! * 100, before = avg(r.slice(2).map(share))! * 100;
    const pts = avg(r.slice(0, 3).map((x) => x.ppr))!;
    if (now - before >= 4 && pts < p.perWeek * 0.95) buy.push({ player: p, why: `Usage up ${round1(now - before)} pts of share; points haven't caught up yet.`, recent: round1(pts), shareNow: round1(now), shareBefore: round1(before) });
    else if (pts > p.perWeek * 1.3 && now - before <= 1) sell.push({ player: p, why: `Scoring ${round1(pts)} lately on flat usage — likely touchdown-driven.`, recent: round1(pts), shareNow: round1(now), shareBefore: round1(before) });
  }
  buy.sort((a, b) => b.player.value - a.player.value);
  sell.sort((a, b) => b.player.value - a.player.value);
  return { buy: buy.slice(0, 15), sell: sell.slice(0, 15) };
}

/* -------------------------------- Bye planner -------------------------------- */

export function allTeams(intel: LabIntel | null) {
  const s = new Set<string>();
  for (const g of intel?.games ?? []) { s.add(g.home); s.add(g.away); }
  return s;
}

export function byeWeeks(intel: LabIntel | null, fromWeek: number, toWeek = 14) {
  const teams = allTeams(intel);
  const out: { week: number; teams: string[] }[] = [];
  for (let w = fromWeek; w <= toWeek; w++) {
    const playing = new Set<string>();
    const games = (intel?.games ?? []).filter((g) => g.week === w);
    if (!games.length) continue;
    for (const g of games) { playing.add(g.home); playing.add(g.away); }
    const bye = [...teams].filter((t) => !playing.has(t)).sort();
    if (bye.length) out.push({ week: w, teams: bye });
  }
  return out;
}

/* ----------------------------- Strength of schedule ----------------------------- */

/** Remaining-schedule ease by team for a position: avg points allowed by opponents (higher = easier). */
export function strengthOfSchedule(intel: LabIntel | null, pos: string, fromWeek: number, weeks?: number[]) {
  const allowed = new Map((intel?.allowed ?? []).filter((a) => a.pos === pos && a.season !== null).map((a) => [a.team, a.season!]));
  const by = new Map<string, number[]>();
  for (const g of intel?.games ?? []) {
    if (g.week < fromWeek || (weeks && !weeks.includes(g.week))) continue;
    const h = allowed.get(g.away), a = allowed.get(g.home);
    if (h !== undefined) (by.get(g.home) ?? by.set(g.home, []).get(g.home)!).push(h);
    if (a !== undefined) (by.get(g.away) ?? by.set(g.away, []).get(g.away)!).push(a);
  }
  return [...by.entries()].map(([team, xs]) => ({ team, ease: round1(avg(xs)!), games: xs.length })).sort((a, b) => b.ease - a.ease);
}

/* ---------------------------- Over/understarted ---------------------------- */

/** Weekly positional finish ranks from usage PPR. */
export function weeklyFinishes(players: LabPlayer[], intel: LabIntel | null) {
  const out = new Map<string, Map<number, number>>();
  if (!intel) return out;
  const pos = new Map(players.map((p) => [p.id, p.pos]));
  const buckets = new Map<string, { id: string; ppr: number }[]>();
  for (const [id, weeks] of Object.entries(intel.usage)) {
    const ps = pos.get(id);
    if (!ps) continue;
    for (const w of weeks) (buckets.get(`${ps}|${w.w}`) ?? buckets.set(`${ps}|${w.w}`, []).get(`${ps}|${w.w}`)!).push({ id, ppr: w.ppr });
  }
  for (const [k, list] of buckets) {
    const w = Number(k.split("|")[1]);
    list.sort((a, b) => b.ppr - a.ppr).forEach((x, i) => (out.get(x.id) ?? out.set(x.id, new Map()).get(x.id)!).set(w, i + 1));
  }
  return out;
}

export function overUnder(players: LabPlayer[], intel: LabIntel | null) {
  const fin = weeklyFinishes(players, intel);
  const over: { player: LabPlayer; rostered: number; finishes: number[] }[] = [];
  const under: { player: LabPlayer; rostered: number; finishes: number[] }[] = [];
  for (const p of players) {
    if (!["QB", "RB", "WR", "TE"].includes(p.pos)) continue;
    const ro = intel?.started?.[p.id] ?? intel?.rostered[p.id];
    const f = [...(fin.get(p.id)?.entries() ?? [])].sort((a, b) => b[0] - a[0]).slice(0, 4).map((x) => x[1]);
    if (ro === undefined || f.length < 3) continue;
    const top12 = f.filter((r) => r <= 12).length;
    if (ro >= 70 && top12 === 0 && !isOut(p.injury)) over.push({ player: p, rostered: ro, finishes: f });
    if (ro <= 40 && top12 >= 2) under.push({ player: p, rostered: ro, finishes: f });
  }
  over.sort((a, b) => b.rostered - a.rostered);
  under.sort((a, b) => a.rostered - b.rostered);
  return { over: over.slice(0, 20), under: under.slice(0, 20) };
}

/* ------------------------------ Weather / script ------------------------------ */

export interface GameFlag { home: string; away: string; flags: string[] }

export function gameFlags(intel: LabIntel | null): GameFlag[] {
  const wx = new Map((intel?.weather ?? []).map((w) => [w.home, w]));
  const out: GameFlag[] = [];
  for (const o of intel?.odds ?? []) {
    const flags: string[] = [];
    const w = wx.get(o.home);
    if (w && !w.dome) {
      if ((w.windMph ?? 0) >= 15) flags.push(`Wind ${Math.round(w.windMph!)} mph — downfield passing and kicks take a hit`);
      if ((w.precipPct ?? 0) >= 50) flags.push(`${Math.round(w.precipPct!)}% rain chance — expect more running`);
    }
    if (o.spreadHome !== null && Math.abs(o.spreadHome) >= 7) {
      const fav = o.spreadHome < 0 ? o.home : o.away, dog = fav === o.home ? o.away : o.home;
      flags.push(`${fav} by ${Math.abs(o.spreadHome)} — ${fav} RBs could close it out, ${dog} likely throwing late`);
    }
    if (flags.length) out.push({ home: o.home, away: o.away, flags });
  }
  return out;
}

/* ---------------------------- Target/touch leaders ---------------------------- */

export type LeaderStat = "tgt" | "air" | "car" | "rz" | "gl";

/** Red-zone / goal-line touches for one player (null when no data). */
export function extraTouches(intel: LabIntel | null, id: string, kind: "rz" | "gl", week?: number | null): number | null {
  const e = intel?.extra?.[id];
  if (!e) return null;
  const m = e[kind];
  if (week != null) return m[String(week)] ?? 0;
  return Object.values(m).reduce((a, b) => a + b, 0);
}

/** Snap % for a player in a week (null when missing). */
export function snapPct(intel: LabIntel | null, id: string, week: number | null | undefined): number | null {
  if (week == null) return null;
  return intel?.extra?.[id]?.snap[String(week)] ?? null;
}

export function leaders(players: LabPlayer[], intel: LabIntel | null, stat: LeaderStat, window: "week" | "season") {
  const rows: { player: LabPlayer; value: number }[] = [];
  for (const p of players) {
    if (stat === "rz" || stat === "gl") {
      const v = extraTouches(intel, p.id, stat, window === "week" ? intel?.lastWeek : null);
      if (v && v > 0) rows.push({ player: p, value: v });
      continue;
    }
    const u = intel?.usage[p.id];
    if (!u?.length) continue;
    const list = window === "week" ? u.filter((x) => x.w === intel!.lastWeek) : u;
    if (!list.length) continue;
    let v: number | null;
    if (stat === "air") v = avg(list.map((x) => x.air).filter((x): x is number => x !== null));
    else {
      const vals = list.map((x) => (stat === "tgt" ? x.tgt : x.car)).filter((x): x is number => x !== null);
      v = vals.length ? vals.reduce((a, b) => a + b, 0) : null;
    }
    if (v === null || v <= 0) continue;
    rows.push({ player: p, value: stat === "air" ? round1(v * 100) : v });
  }
  return rows.sort((a, b) => b.value - a.value).slice(0, 40);
}

/* -------------------------------------------------------------------------- */

function ord(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]!);
}
function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }
export const dash = (v: number | null | undefined, suffix = "") => (v === null || v === undefined || Number.isNaN(v) ? "—" : `${v}${suffix}`);
