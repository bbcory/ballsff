import { tradeTargetStory } from "./trade-target-story";
/**
 * Lab boards: client-safe math for the extra Lab tools. Inputs are the public
 * pool plus raw usage/schedule facts from getLabIntel. Missing data stays
 * null so the UI shows a dash — nothing is invented.
 */
import type { KickingContext, KickVenue } from "./kicker-streams";
import { dstWeeks, type DstExpected, type DstPointParts } from "./dst-streams";
import { DEFAULT_SCORING, type ScoringRules } from "./league-settings";
import type { ScoringAgg, TeamContext } from "./team-context";
import { faabRange, isOut, round1, type LabPlayer } from "./lab";
import { availability, depthChart } from "./player-context";

export interface UsageWeek {
  w: number;
  /** Team at the time of the recorded game; never borrow pre-trade usage for team context. */
  team?: string;
  tgt: number | null;
  tgtShare: number | null;
  air: number | null;
  car: number;
  carShare: number | null;
  ppr: number;
  /** Advanced (nflverse) — optional, null/absent when the feed lacks it. */
  wopr?: number | null;
  rec?: number | null;
  recYd?: number | null;
  rushYd?: number | null;
  recEpa?: number | null;
  rushEpa?: number | null;
  passEpa?: number | null;
  att?: number | null;
  cpoe?: number | null;
  explosive?: number | null;
  tds?: number | null;
  /** Deep weekly stats when the feeds have them: xfp, air_yd, yac, rec_fd, rush_fd, drops, rec_btk, rush_btk, yaco, ybc, sep, yacoe, adot, ryoe, box8, dpick. */
  x?: Record<string, number>;
}

export interface LabIntel {
  statsThrough?: number | null;
  statsPulledAt?: string | null;
  expectedThrough?: number | null;
  season: number;
  week: number;
  /** Latest week with usage data. */
  lastWeek: number | null;
  usage: Record<string, UsageWeek[]>;
  /** Weeks merged from our own live box scores before the slow public feed publishes them — label as in progress. */
  partialWeeks?: number[];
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
  extra?: Record<string, { snap: Record<string, number>; rz: Record<string, number>; gl: Record<string, number>; adv?: Record<string, Record<string, number>> }>;
  /** Last week's rest-of-season rank by pool id. */
  rosPrev: Record<string, number>;
  /** Age and NFL seasons by pool id. */
  profile?: Record<string, { age: number | null; exp: number | null }>;
  /** Pre-game projection we saved per played week (week -> pts, this scoring), by pool id. */
  projByWeek?: Record<string, Record<string, number>>;
  /** Season-to-date drive and kick totals by team, for Kicker streams (src/lib/kicker-streams.ts). */
  kicking?: KickingContext;
  /** Season-to-date team efficiency / takeaways (offense and defense), from the weekly pbp import. */
  teams?: TeamContext;
  /** Scoring chances and expected TDs by pool id, from the weekly pbp import. */
  scoring?: Record<string, ScoringAgg>;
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
  if (p.week === 0) return isOut(p.injury) ? `${p.name} carries a ${p.injury} designation.` : p.opp ? "No positive projection is available; check his game status." : "No opponent is listed this week; check the schedule.";
  const bits: string[] = [];
  if (mRank !== null) bits.push(mRank <= 8 ? `soft matchup (${ord(mRank)} easiest vs ${p.pos})` : mRank >= 25 ? `tough matchup (${ord(mRank)} vs ${p.pos})` : `neutral matchup`);
  if (p.pos === "RB" && u.carShare !== null) bits.push(`${Math.round(u.carShare)}% of carries lately`);
  else if (u.tgtShare !== null && p.pos !== "QB") bits.push(`${Math.round(u.tgtShare)}% target share lately`);
  if (p.injury) bits.push(`${p.injury} designation — check final availability`);
  if (p.why?.length) bits.push(...p.why.slice(0, 2));
  return bits.length ? `${cap(bits.join(", "))}.` : "Detailed workload and matchup context is unavailable; this is a model lean, not a confirmed role advantage.";
}

/* -------------------------------- Handcuffs -------------------------------- */

export interface Handcuff {
  starter: LabPlayer;
  backup: LabPlayer;
  third: LabPlayer | null;
  backupShare: number | null;
  starterShare: number | null;
  backupTgt: number | null;
  /** Projected weekly points for the backup if the starter misses time. */
  ifOut: number;
  /** Games the lead back is expected to miss over the rest of the season. */
  expStarts: number;
  /** Backup's expected points over the rest of the season, counting those starts. */
  rosValue: number;
  /** Backup is starting right now because the lead is out short-term. */
  startingNow: boolean;
  risk: string | null;
  reason: string;
}

/**
 * Lead back = who holds the job when healthy (usage share in games played,
 * recent games weighted up). Players on IR are off the chart, so the next
 * man up becomes the lead instead of being listed as a handcuff.
 */
export function handcuffBoard(players: LabPlayer[], intel: LabIntel | null, weeksLeft = 8): Handcuff[] {
  const roles = depthChart(players, intel?.usage);
  const byTeam = new Map<string, LabPlayer[]>();
  for (const p of players) {
    const r = roles.get(p.id);
    if (p.pos === "RB" && p.team && r && r.order < 99) (byTeam.get(p.team) ?? byTeam.set(p.team, []).get(p.team)!).push(p);
  }
  const out: Handcuff[] = [];
  for (const [, rbs] of byTeam) {
    rbs.sort((a, b) => roles.get(a.id)!.order - roles.get(b.id)!.order);
    // A clear lead back (more weekly points or a bigger healthy share) is never a
    // handcuff, even when a thin recent sample puts him second on the chart.
    if (rbs[0] && rbs[1] && !roles.get(rbs[1].id)!.fillIn) {
      const a = rbs[0], b = rbs[1];
      const ra = roles.get(a.id)!, rb = roles.get(b.id)!;
      if (b.perWeek > a.perWeek * 1.15 || ((rb.share ?? 0) > (ra.share ?? 0) && b.perWeek >= a.perWeek)) [rbs[0], rbs[1]] = [b, a];
    }
    const [starter, backup, third0] = rbs;
    if (!starter || !backup) continue;
    const sr = roles.get(starter.id)!, br = roles.get(backup.id)!;
    // Proven starters (top-tier weekly value) on the bench only by injury aren't stashes.
    if (!br.fillIn && backup.perWeek >= 14) continue;
    const tr = third0 ? roles.get(third0.id)! : null;
    const third = third0 && (tr?.share ?? 0) >= 12 ? third0 : null;
    const bu = usageSummary(intel?.usage[backup.id]);
    // Fitted on 237 games a lead back missed (nflverse 2021–2026): the next back
    // scores about 1.39× his usual plus 35% of the gap to the lead. Room shape
    // (bell-cow, committee) added nothing reliable on top.
    const gap = Math.max(0, starter.perWeek - backup.perWeek);
    const cap = Math.max(starter.perWeek * 0.95, backup.perWeek * 1.4);
    const ifOut = round1(Math.max(backup.perWeek, Math.min(cap, HANDCUFF_MODEL.ownScale * backup.perWeek + HANDCUFF_MODEL.gapShare * gap)));
    const startingNow = br.fillIn;
    const reason = startingNow
      ? `Starting while ${starter.name} is out — a waiver add for now, a handcuff once he's back.`
      : br.share !== null && br.share >= 25
        ? `Already takes ${Math.round(br.share)}% of the backfield work.`
        : bu.tgt !== null && bu.tgt >= 3
          ? `Passing-down role: about ${bu.tgt} targets a game.`
          : third
            ? `Would likely split work with ${third.name}.`
            : `Clear next man up behind ${starter.name}.`;
    const risk = sr.note && sr.leadOnIr ? sr.note : starter.injury ? `${starter.name}: ${starter.injury}` : null;
    // Lead backs miss about 11% of games (same replay); an Out/Doubtful lead adds this week.
    const outNow = startingNow || /^(out|doubtful)$/i.test(starter.injury.trim());
    const left = Math.max(1, weeksLeft);
    const expStarts = round1(Math.min(left, (outNow ? 1 : 0) + (left - (outNow ? 1 : 0)) * HANDCUFF_MODEL.missRate));
    const rosValue = round1(backup.perWeek * (left - expStarts) + ifOut * expStarts);
    out.push({ starter, backup, third, backupShare: br.share, starterShare: sr.share, backupTgt: bu.tgt, ifOut, expStarts, rosValue, startingNow, risk, reason });
  }
  // Rank by the backup's expected points the rest of the way: his own weekly
  // points plus the bump in the games the lead is expected to miss.
  return out.sort((a, b) => b.rosValue - a.rosValue || b.ifOut - a.ifOut);
}

/** Fitted on nflverse play-by-play 2021 through week 9 of 2026 (237 missed games by a lead back). */
export const HANDCUFF_MODEL = { ownScale: 1.39, gapShare: 0.35, missRate: 0.11 } as const;

/* ------------------------------- Usage movers ------------------------------- */

/** 0 = whole season (second half vs first half). */
export type MoverWindow = 1 | 2 | 3 | 5 | 0;

export interface Mover {
  player: LabPlayer;
  kind: "targets" | "carries";
  before: number;
  now: number;
  jump: number;
  ptsBefore: number;
  ptsNow: number;
  snapBefore: number | null;
  snapNow: number | null;
  airNow: number | null;
  rzNow: number | null;
  touchesNow: number;
  games: number;
  note: string | null;
  rostered: number | null;
  faab: { low: number; high: number };
}

/** Split a player's games into "recent window" and "before" for a window. */
function splitWindow(u: UsageWeek[], window: MoverWindow) {
  const sorted = [...u].sort((a, b) => b.w - a.w);
  if (sorted.length < 2) return null;
  const k = window === 0 || window >= sorted.length ? Math.max(1, Math.floor(sorted.length / 2)) : window;
  return { now: sorted.slice(0, k), before: sorted.slice(k) };
}

/**
 * Biggest usage moves up or down: target share (WR/TE, receiving backs) or
 * carry share (RB) over the window vs the games before it.
 */
export function usageMovers(players: LabPlayer[], intel: LabIntel | null, opts: { window?: MoverWindow; dir?: "up" | "down"; budget?: number; weeksLeft?: number } = {}): Mover[] {
  if (!intel?.lastWeek) return [];
  const window = opts.window ?? 1, dir = opts.dir ?? "up";
  const roles = depthChart(players, intel.usage);
  const out: Mover[] = [];
  for (const p of players) {
    if (!["RB", "WR", "TE"].includes(p.pos) || availability(p.injury) === "long") continue;
    if (dir === "up" && isOut(p.injury)) continue;
    // A drop while hurt isn't a lost role: skip anyone carrying an injury tag.
    if (dir === "down" && availability(p.injury) !== "healthy") continue;
    const raw = intel.usage[p.id];
    if (!raw?.length) continue;
    // Byes and missed games have no row; also drop games he left early
    // (low snaps, or barely touched the ball against his usual workload).
    const usual = avg(raw.map((x) => x.car + (x.tgt ?? 0))) ?? 0;
    const u = raw.filter((x) => {
      const snap = snapPct(intel, p.id, x.w);
      if (snap !== null) return snap >= 35;
      return !(usual >= 6 && x.car + (x.tgt ?? 0) <= Math.max(1, usual * 0.25));
    });
    if (!u.length) continue;
    const sp = splitWindow(u, window);
    if (!sp || !sp.before.length) continue;
    const m = (xs: UsageWeek[], f: (x: UsageWeek) => number | null) => avg(xs.map(f).filter((v): v is number => v !== null));
    const t = { now: m(sp.now, (x) => x.tgtShare), before: m(sp.before, (x) => x.tgtShare) };
    const c = { now: m(sp.now, (x) => x.carShare), before: m(sp.before, (x) => x.carShare) };
    const tj = t.now !== null && t.before !== null ? (t.now - t.before) * 100 : null;
    const cj = p.pos === "RB" && c.now !== null && c.before !== null ? (c.now - c.before) * 100 : null;
    const pickCarry = cj !== null && (tj === null || (dir === "up" ? cj > tj : cj < tj));
    const jump = pickCarry ? cj! : tj;
    if (jump === null) continue;
    if (dir === "up" ? jump < 5 : jump > -5) continue;
    const ptsBefore = avg(sp.before.map((x) => x.ppr)) ?? 0, ptsNow = avg(sp.now.map((x) => x.ppr)) ?? 0;
    if (dir === "down" && ptsBefore < 7) continue;
    const snapAvg = (xs: UsageWeek[]) => { const v = xs.map((x) => snapPct(intel, p.id, x.w)).filter((x): x is number => x !== null); return v.length ? Math.round(avg(v)!) : null; };
    const rz = sp.now.map((x) => extraTouches(intel, p.id, "rz", x.w)).filter((x): x is number => x !== null);
    const role = roles.get(p.id);
    const kind = pickCarry ? "carries" as const : "targets" as const;
    out.push({
      player: p, kind,
      before: round1((pickCarry ? c.before! : t.before!) * 100), now: round1((pickCarry ? c.now! : t.now!) * 100), jump: round1(jump),
      ptsBefore: round1(ptsBefore), ptsNow: round1(ptsNow),
      snapBefore: snapAvg(sp.before), snapNow: snapAvg(sp.now),
      airNow: (() => { const v = m(sp.now, (x) => x.air); return v === null ? null : round1(v * 100); })(),
      rzNow: rz.length ? round1(rz.reduce((a, b) => a + b, 0) / rz.length) : null,
      touchesNow: round1(avg(sp.now.map((x) => x.car + (x.tgt ?? 0))) ?? 0),
      games: sp.now.length,
      note: role?.note ?? (isOut(p.injury) ? `${p.injury} — the dip may be injury-related` : null),
      rostered: intel.rostered[p.id] ?? null,
      faab: dir === "up" && !role?.fillIn ? faabRange(Math.max(1, p.vor + jump / 5), opts.budget ?? 100, opts.weeksLeft ?? 10) : { low: 0, high: 0 },
    });
  }
  return out.sort((a, b) => (dir === "up" ? b.jump - a.jump : a.jump - b.jump)).slice(0, 40);
}

/** Back-compat: last week's risers. */
export function waiverRisers(free: LabPlayer[], intel: LabIntel | null, budget = 100, weeksLeft = 10) {
  return usageMovers(free, intel, { window: 1, dir: "up", budget, weeksLeft });
}

/* ------------------------------ Range / Boom-bust ------------------------------ */

export interface Range { floor: number | null; median: number; ceiling: number | null }

export function outcomeRange(p: LabPlayer): Range {
  if (p.week <= 0 || p.ppg <= 0 || p.games < 2) return { floor: null, median: p.week, ceiling: null };
  // Season floor/ceiling describe spread around the season average; re-center that spread on
  // this week's projection so floor < projection < ceiling always holds.
  const lo = Math.min(0.8, Math.max(0.3, 1 - p.floor / p.ppg));
  const hi = Math.min(1.2, Math.max(0.3, p.ceiling / p.ppg - 1));
  return { floor: round1(Math.max(0, p.week * (1 - lo))), median: p.week, ceiling: round1(p.week * (1 + hi)) };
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

/** Ranked by format-aware value (scarcity + QB discount), not raw points. */
export function rosRanks(players: LabPlayer[]) {
  const sorted = [...players].filter((p) => p.pos !== "K" && p.pos !== "DEF").sort((a, b) => b.value - a.value || b.ros - a.ros);
  return sorted.map((p, i) => ({ player: p, rank: i + 1 }));
}

/* ------------------------------- Trade targets ------------------------------- */

export interface TradeTarget {
  tradeValueGain?: number;
  marketGap?: number;
  recent5?: number | null;
  expected5?: number | null;
  player: LabPlayer;
  why: string;
  reasons: string[];
  /** What to actually do about it. */
  action: string;
  confidence: "High" | "Medium" | "Low";
  recent: number | null;
  expected: number | null;
  shareNow: number | null;
  shareBefore: number | null;
  /** Upcoming schedule rank for his position, 1 = easiest (next 4 weeks). */
  scheduleRank: number | null;
  rostered: number | null;
}

/** Rough PPR points a game's volume usually produces (league-average efficiency). */
export function expectedFromVolume(pos: string, x: UsageWeek) {
  const t = x.tgt ?? 0;
  const perTgt = pos === "TE" ? 1.45 : pos === "RB" ? 1.35 : 1.6;
  return t * perTgt + x.car * 0.72;
}

/** Remaining-schedule rank by team for a position over the next `n` weeks (1 = easiest). */
export function upcomingScheduleRanks(intel: LabIntel | null, pos: string, fromWeek: number, n = 4): Map<string, number> {
  // (Kept per intel: lists ask for the same ranks once per row.)
  const kept = intel ? scheduleRanks.get(intel) ?? scheduleRanks.set(intel, new Map()).get(intel)! : null;
  const key = `${pos}|${fromWeek}|${n}`;
  const hit = kept?.get(key);
  if (hit) return hit;
  const weeks = Array.from({ length: n }, (_, i) => fromWeek + i);
  const list = strengthOfSchedule(intel, pos, fromWeek, weeks);
  const made = new Map(list.map((r, i) => [r.team, i + 1]));
  kept?.set(key, made);
  return made;
}
const scheduleRanks = new WeakMap<LabIntel, Map<string, Map<string, number>>>();

export function tradeTargets(players: LabPlayer[], intel: LabIntel | null, leagueTeams = 12) {
  const buy: TradeTarget[] = [], sell: TradeTarget[] = [];
  if (!intel?.lastWeek) return { buy, sell };
  const ourRanks = new Map(rosRanks(players).map((x) => [x.player.id, x.rank]));
  const positionRanks = new Map<string, number>();
  for (const pos of ["RB", "WR", "TE"]) players.filter((p) => p.pos === pos).sort((a, b) => b.perWeek - a.perWeek).forEach((p, i) => positionRanks.set(p.id, i + 1));
  const relevant = (p: LabPlayer) => (intel.rostered[p.id] ?? 0) >= 60 || (positionRanks.get(p.id) ?? Infinity) <= Math.round((p.pos === "TE" ? 15 : 36) * leagueTeams / 12);
  const positionRates = new Map<string, number>();
  for (const pos of ["RB", "WR", "TE"]) {
    const rows = players.filter((p) => p.pos === pos).flatMap((p) => intel.usage[p.id] ?? []).filter((x) => x.tds != null);
    const opportunities = rows.reduce((n, x) => n + x.car + (x.tgt ?? 0), 0);
    if (opportunities) positionRates.set(pos, rows.reduce((n, x) => n + x.tds!, 0) / opportunities);
  }
  const roles = depthChart(players, intel.usage);
  const sched = new Map(["RB", "WR", "TE"].map((pos) => [pos, upcomingScheduleRanks(intel, pos, intel.week)]));
  // Teammates playing hurt whose role visibly shrank (from usage, not the tag).
  const hurt = new Map<string, { id: string; name: string; tag: string; shareBefore: number; shareNow: number }[]>();
  const room = (pos: string) => (pos === "RB" ? "RB" : "PC");
  for (const p of players) {
    if (!["RB", "WR", "TE"].includes(p.pos) || availability(p.injury) !== "questionable") continue;
    const u = recent(intel.usage[p.id], 5);
    if (u.length < 3) continue;
    const sh = (x: UsageWeek) => (p.pos === "RB" ? Math.max(x.carShare ?? 0, x.tgtShare ?? 0) : x.tgtShare ?? 0);
    const n = avg(u.slice(0, 2).map(sh))! * 100, b = avg(u.slice(2).map(sh))! * 100;
    if (b - n < 4) continue;
    const k = `${p.team}|${room(p.pos)}`;
    (hurt.get(k) ?? hurt.set(k, []).get(k)!).push({ id: p.id, name: p.name, tag: p.injury, shareBefore: round1(b), shareNow: round1(n) });
  }
  for (const p of players) {
    if (!["RB", "WR", "TE"].includes(p.pos) || availability(p.injury) === "long" || p.perWeek < 7) continue;
    const r = recent(intel.usage[p.id], 5);
    if (r.length < 3) continue;
    const role = roles.get(p.id);
    const share = (x: UsageWeek) => (p.pos === "RB" ? Math.max(x.carShare ?? 0, x.tgtShare ?? 0) : x.tgtShare ?? 0);
    const now = avg(r.slice(0, 2).map(share))! * 100, before = avg(r.slice(2).map(share))! * 100;
    const pts = avg(r.slice(0, 3).map((x) => x.ppr))!;
    const xp = avg(r.slice(0, 3).map((x) => expectedFromVolume(p.pos, x)))!;
    const luck = pts - xp;
    const pts5 = avg(r.map((x) => x.ppr))!;
    const xp5 = avg(r.map((x) => expectedFromVolume(p.pos, x)))!;
    // rosPrev is a historical model rank, not an external provider quote.
    const previousRank = intel.rosPrev[p.id];
    const marketGap = previousRank != null ? (ourRanks.get(p.id) ?? previousRank) - previousRank : 0;
    const marketSell = marketGap >= 12 && relevant(p);
    const tradeValueGain = round1(Math.max(0, marketGap) + Math.max(0, luck) * Math.max(1, pts / Math.max(1, p.perWeek)));

    const sr = sched.get(p.pos)?.get(p.team) ?? null;
    const teams = sched.get(p.pos)?.size ?? 32;
    const base = { tradeValueGain, marketGap, recent5: round1(pts5), expected5: round1(xp5), player: p, recent: round1(pts), expected: round1(xp), shareNow: round1(now), shareBefore: round1(before), scheduleRank: sr, rostered: intel.rostered[p.id] ?? null };
    // A fill-in's numbers vanish when the starter returns: never a buy, often a sell.
    if (role?.fillIn) {
      if (pts >= 10 && relevant(p)) sell.push({ ...base, why: `${p.name.split(" ").slice(-1)[0]} is averaging ${round1(pts)} as a fill-in — ${role.lead?.name ?? "the starter"} takes the job back when healthy.`, reasons: [role.note!], action: `Sell now — ${round1(pts)} pts/g is a fill-in's price; once ${role.lead?.name ?? "the starter"} is back he's a backup.`, confidence: "High" });
      continue;
    }
    if (role && role.role !== "lead" && p.pos === "RB" && !marketSell) continue;

    const ids = r.map((x) => x.w);
    const snaps = ids.map((w) => snapPct(intel, p.id, w));
    const sAvg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? Math.round(avg(v)!) : null; };
    const rzs = ids.slice(0, 3).map((w) => extraTouches(intel, p.id, "rz", w)).filter((x): x is number => x !== null);
    const tdv = r.slice(0, 3).map((x) => x.tds).filter((x): x is number => x != null);
    const adv = avg(r.slice(0, 3).map((x) => x.x?.["adot"]).filter((x): x is number => x != null));
    const wopr = avg(r.slice(0, 3).map((x) => x.wopr).filter((x): x is number => x != null));
    const g = intel.odds.find((o) => o.home === p.team || o.away === p.team);
    const implied = g ? (g.home === p.team ? g.impliedHome : g.impliedAway) : null;
    const tdRows = r.filter((x) => x.tds != null);
    const opportunities = tdRows.reduce((n, x) => n + x.car + (x.tgt ?? 0), 0);
    const facts = {
      marketGap, pointsLast5: pts5, expectedLast5: xp5,
      tdRate: opportunities ? tdRows.reduce((n, x) => n + x.tds!, 0) / opportunities : null,
      positionTdRate: positionRates.get(p.pos) ?? null,
      returningTeammate: role?.lead && role.lead.id !== p.id && availability(role.lead.injury) !== "healthy" ? `${role.lead.name} returning could cut into his role. ${role.note ?? ""}` : null,
      name: p.name, pos: p.pos, shareBefore: round1(before), shareNow: round1(now), pts, xp, perWeek: p.perWeek,
      tdsLast3: tdv.length ? tdv.reduce((a, b) => a + b, 0) : null,
      snapBefore: sAvg(snaps.slice(2)), snapNow: sAvg(snaps.slice(0, 2)),
      rzPerGame: rzs.length ? rzs.reduce((a, b) => a + b, 0) / rzs.length : null,
      adot: adv, wopr, implied: implied === null ? null : round1(implied), schedRank: sr, teams,
      rostered: intel.rostered[p.id] ?? null, started: intel.started?.[p.id] ?? null,
      injuryTag: availability(p.injury) === "questionable" ? p.injury : null,
      missedRecently: Math.max(0, (r[0]!.w - r[r.length - 1]!.w + 1) - r.length - byeGaps(intel, p.team, r[r.length - 1]!.w, r[0]!.w)),
      hurtTeammate: (hurt.get(`${p.team}|${room(p.pos)}`) ?? []).find((h) => h.id !== p.id) ?? null,
      age: intel.profile?.[p.id]?.age ?? null, projTrend: p.trend, leadOnIrNote: role?.leadOnIr ? role.note ?? null : null, games: r.length,
    };

    const shareUp = now - before >= 4;
    const unlucky = luck <= -3;
    if (!marketSell && ((shareUp && pts < p.perWeek * 0.95) || (unlucky && now - before > -3))) {
      if (sr !== null && sr > teams - 6) continue; // brutal stretch ahead — not the moment to buy
      const s = tradeTargetStory({ ...facts, side: "buy" });
      if (s.keep) buy.push({ ...base, why: s.why, reasons: s.reasons.slice(1), action: s.action, confidence: s.confidence });
      continue;
    }
    // Elite players beat league-average efficiency every week; only flag
    // output well beyond both his volume and his own outlook.
    const lucky = xp > 0 && pts / xp >= 1.4 && pts > p.perWeek * 1.2;
    if (relevant(p) && (marketSell || (lucky && now - before <= 1))) {
      if (!marketSell && sr !== null && sr <= 6) continue; // easy stretch ahead — hold
      const s = tradeTargetStory({ ...facts, side: "sell" });
      if (s.keep) sell.push({ ...base, why: s.why, reasons: s.reasons.slice(1), action: s.action, confidence: s.confidence });
    }
  }
  buy.sort((a, b) => b.player.value - a.player.value);
  sell.sort((a, b) => (b.tradeValueGain ?? 0) - (a.tradeValueGain ?? 0));
  return { buy: buy.slice(0, 15), sell: sell.slice(0, 15) };
}

/** Weeks in [from, to] where the team had no game (byes inside a usage window). */
function byeGaps(intel: LabIntel, team: string, from: number, to: number) {
  let n = 0;
  for (let w = from; w <= to; w++) if (!intel.games.some((g) => g.week === w && (g.home === team || g.away === team)) && intel.games.some((g) => g.week === w)) n++;
  return n;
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
export interface SosOpp { week: number; opp: string; home: boolean; allowed: number; rank: number }

export function strengthOfSchedule(intel: LabIntel | null, pos: string, fromWeek: number, weeks?: number[]) {
  const allowed = new Map((intel?.allowed ?? []).filter((a) => a.pos === pos && a.season !== null).map((a) => [a.team, a.season!]));
  // Rank 1 = defense that gives up the most to this position (easiest matchup).
  const rankOf = new Map([...allowed.entries()].sort((a, b) => b[1] - a[1]).map(([t], i) => [t, i + 1]));
  const by = new Map<string, SosOpp[]>();
  const add = (team: string, opp: string, week: number, home: boolean) => {
    const v = allowed.get(opp);
    if (v === undefined) return;
    (by.get(team) ?? by.set(team, []).get(team)!).push({ week, opp, home, allowed: v, rank: rankOf.get(opp)! });
  };
  for (const g of intel?.games ?? []) {
    if (g.week < fromWeek || (weeks && !weeks.includes(g.week))) continue;
    add(g.home, g.away, g.week, true);
    add(g.away, g.home, g.week, false);
  }
  return [...by.entries()].map(([team, opps]) => ({
    team, ease: round1(avg(opps.map((o) => o.allowed))!), games: opps.length,
    opps: opps.sort((a, b) => a.week - b.week),
  })).sort((a, b) => b.ease - a.ease);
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

export interface OverUnderRow { player: LabPlayer; rostered: number; finishes: number[]; posRank: number | null; reasons: string[] }

/** Start-worthy finish line by position (weekly). */
const STARTER_LINE: Record<string, number> = { QB: 12, RB: 24, WR: 30, TE: 12 };

export function overUnder(players: LabPlayer[], intel: LabIntel | null) {
  const fin = weeklyFinishes(players, intel);
  const ranks = new Map<string, number>();
  for (const pos of SKILL) players.filter((p) => p.pos === pos && p.week > 0).sort((a, b) => b.week - a.week).forEach((p, i) => ranks.set(p.id, i + 1));
  const over: OverUnderRow[] = [];
  const under: OverUnderRow[] = [];
  for (const p of players) {
    if (!(SKILL as readonly string[]).includes(p.pos) || availability(p.injury) === "long") continue;
    const ro = intel?.started?.[p.id] ?? intel?.rostered[p.id];
    const f = [...(fin.get(p.id)?.entries() ?? [])].sort((a, b) => b[0] - a[0]).slice(0, 4).map((x) => x[1]);
    if (ro === undefined || f.length < 3) continue;
    const line = STARTER_LINE[p.pos] ?? 24;
    const good = f.filter((r) => r <= line).length;
    const u = usageSummary(intel?.usage[p.id]);
    const pr = ranks.get(p.id) ?? null;
    const usage = p.pos === "RB" && u.carShare !== null ? `${Math.round(u.carShare)}% of carries` : u.tgtShare !== null && p.pos !== "QB" ? `${Math.round(u.tgtShare)}% target share` : null;
    if (ro >= 70 && good <= 1 && !isOut(p.injury)) {
      const reasons = [`Started in ${Math.round(ro)}% of leagues, but a startable ${p.pos} (top ${line}) in only ${good} of his last ${f.length}.`];
      if (usage) reasons.push(`Usage lately: ${usage}${u.last3Ppr !== null ? `, ${u.last3Ppr} pts a game` : ""}.`);
      if (pr !== null) reasons.push(pr > line ? `This week he projects as ${p.pos}${pr} — bench-level.` : `This week he still projects as ${p.pos}${pr}, so name value isn't the only reason.`);
      over.push({ player: p, rostered: ro, finishes: f, posRank: pr, reasons });
    }
    if (ro <= 45 && good >= 2) {
      const reasons = [`A startable ${p.pos} (top ${line}) in ${good} of his last ${f.length}, yet only ${Math.round(ro)}% ${intel?.started ? "start" : "roster"} him.`];
      if (usage) reasons.push(`Usage lately: ${usage}${u.last3Ppr !== null ? `, ${u.last3Ppr} pts a game` : ""}.`);
      if (pr !== null) reasons.push(`Projects as ${p.pos}${pr} this week${p.opp ? ` vs ${p.opp}` : ""}.`);
      under.push({ player: p, rostered: ro, finishes: f, posRank: pr, reasons });
    }
  }
  over.sort((a, b) => b.rostered - a.rostered);
  under.sort((a, b) => a.rostered - b.rostered);
  return { over: over.slice(0, 20), under: under.slice(0, 20) };
}

/* -------------------------------- Boom / bust -------------------------------- */

/** Points that make a "useful start" by position (PPR, weekly). */
export const USEFUL_LINE: Record<string, number> = { QB: 18, RB: 12, WR: 12, TE: 9 };

export interface BoomBustProfile {
  weeks: { w: number; pts: number; kind: "boom" | "bust" | "ok" }[];
  mean: number;
  booms: number;
  busts: number;
  /** % of games at or above the useful-start line. */
  consistency: number;
  /** Share of points that came from above-volume output (TD/big-play luck), -100..100. */
  tdDependence: number | null;
  airShare: number | null;
  driver: string;
}

export function boomBustProfile(p: LabPlayer, intel: LabIntel | null): BoomBustProfile | null {
  const u = [...(intel?.usage[p.id] ?? [])].sort((a, b) => a.w - b.w);
  if (u.length < 3) return null;
  const pts = u.map((x) => x.ppr);
  const mean = avg(pts)!;
  if (mean < 3) return null;
  const line = USEFUL_LINE[p.pos] ?? 12;
  const weeks = u.map((x) => ({ w: x.w, pts: x.ppr, kind: (x.ppr >= Math.max(line * 1.6, mean * 1.5) ? "boom" : x.ppr < Math.min(line * 0.55, mean * 0.5) ? "bust" : "ok") as "boom" | "bust" | "ok" }));
  const xp = p.pos === "QB" ? null : avg(u.map((x) => expectedFromVolume(p.pos, x)));
  const td = xp !== null && mean > 0 ? Math.round(((mean - xp) / mean) * 100) : null;
  const air = avg(u.map((x) => x.air).filter((v): v is number => v !== null));
  const booms = weeks.filter((w) => w.kind === "boom").length, busts = weeks.filter((w) => w.kind === "bust").length;
  const low = Math.min(...pts), high = Math.max(...pts), n = pts.length;
  const useful = pts.filter((x) => x >= line).length;
  const driver = td !== null && td >= 25
    ? `${td}% of his ${round1(mean)} pts/g comes from beyond what his volume (${round1(xp!)} pts) supports — touchdowns drive the spikes, so ${booms} boom week${booms === 1 ? "" : "s"} may not repeat.`
    : air !== null && air >= 0.3
      ? `He owns ${Math.round(air * 100)}% of team air yards: ${booms} boom and ${busts} bust weeks in ${n}, ranging ${round1(low)} to ${round1(high)}.`
      : td !== null && td <= -15
        ? `His volume is worth ${round1(xp!)} pts/g but he's scored ${round1(mean)} — ${Math.abs(td)}% short, so the booms should come if the role holds.`
        : busts === 0
          ? `No bust in ${n} games; his worst was ${round1(low)} and he cleared the ${line}-pt useful line ${useful} of ${n} times.`
          : `${booms} boom / ${busts} bust in ${n} games (${round1(low)}–${round1(high)}); useful ${useful} of ${n} weeks — ${useful / n >= 0.6 ? "a startable floor with occasional duds" : "a matchup-dependent flex"}.`;
  return { weeks, mean: round1(mean), booms, busts, consistency: Math.round((pts.filter((x) => x >= line).length / pts.length) * 100), tdDependence: td, airShare: air === null ? null : round1(air * 100), driver };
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

export type LeaderStat =
  | "tgt" | "tgtShare" | "air" | "wopr" | "car" | "carShare" | "touches" | "rz" | "gl" | "snap" | "ppr"
  | "pprTouch" | "ydsTouch" | "ydsTgt" | "ypc" | "catch" | "recEpa" | "rushEpa" | "explosive" | "tds"
  | "passEpa" | "cpoe"
  | "xfp" | "sep" | "yacoe" | "ryoe" | "adot" | "yacoAtt" | "btk" | "dropRate" | "fd" | "big20"
  | "deepTgt" | "deepRate" | "deepRec" | "deepYd" | "ezTgt" | "uay" | "tgt3d" | "hvt" | "deepAttRate" | "scr";
/** 1 = last week, 3 = last 3, 0 = season. */
export type LeaderWindow = 1 | 3 | 0;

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

export interface LeaderRow { player: LabPlayer; value: number; perGame: number; games: number; trend: number | null; ppg: number | null }

export type LeaderGroup = "Usage" | "Deep & scoring" | "Efficiency" | "Next Gen" | "Passing";
export const LEADER_META: Record<LeaderStat, { label: string; unit: string; total: boolean; group: LeaderGroup; ratio?: boolean; hint: string; pos?: string[] }> = {
  tgt: { label: "Targets", unit: "targets", total: true, group: "Usage", hint: "Passes thrown his way." },
  tgtShare: { label: "Target share", unit: "% share", total: false, group: "Usage", hint: "Share of his team's targets." },
  air: { label: "Air yards", unit: "% air yds", total: false, group: "Usage", hint: "Share of his team's air yards — how far downfield he's targeted." },
  wopr: { label: "WOPR", unit: "WOPR", total: false, group: "Usage", hint: "Weighted opportunity: 1.5× target share + 0.7× air-yards share. Best single receiver-volume number." },
  car: { label: "Carries", unit: "carries", total: true, group: "Usage", hint: "Rushing attempts." },
  carShare: { label: "Carry share", unit: "% carries", total: false, group: "Usage", hint: "Share of his team's carries." },
  touches: { label: "Touches", unit: "tgt + car", total: true, group: "Usage", hint: "Targets plus carries." },
  rz: { label: "Red zone", unit: "RZ looks", total: true, group: "Usage", hint: "Targets and carries inside the 20." },
  gl: { label: "Goal line", unit: "GL carries", total: true, group: "Usage", hint: "Carries inside the 5." },
  snap: { label: "Snap %", unit: "% snaps", total: false, group: "Usage", hint: "Share of offensive snaps played." },
  ppr: { label: "PPR points", unit: "points", total: true, group: "Efficiency", hint: "Full-PPR fantasy points." },
  pprTouch: { label: "Pts/touch", unit: "PPR/touch", total: false, ratio: true, group: "Efficiency", hint: "PPR points per target + carry. High = makes the most of each look." },
  ydsTouch: { label: "Yds/touch", unit: "yds/touch", total: false, ratio: true, group: "Efficiency", hint: "Scrimmage yards per target + carry." },
  ydsTgt: { label: "Yds/target", unit: "yds/tgt", total: false, ratio: true, group: "Efficiency", hint: "Receiving yards per target.", pos: ["RB", "WR", "TE"] },
  ypc: { label: "Yds/carry", unit: "yds/car", total: false, ratio: true, group: "Efficiency", hint: "Rushing yards per carry." },
  catch: { label: "Catch %", unit: "% caught", total: false, ratio: true, group: "Efficiency", hint: "Receptions per target.", pos: ["RB", "WR", "TE"] },
  recEpa: { label: "Rec EPA/tgt", unit: "EPA/tgt", total: false, ratio: true, group: "Efficiency", hint: "Expected points added per target — how much each look moves the offense.", pos: ["RB", "WR", "TE"] },
  rushEpa: { label: "Rush EPA/car", unit: "EPA/car", total: false, ratio: true, group: "Efficiency", hint: "Expected points added per carry." },
  explosive: { label: "Explosive", unit: "10+ yd plays", total: true, group: "Efficiency", hint: "Runs and catches of 10+ yards." },
  tds: { label: "Touchdowns", unit: "TDs", total: true, group: "Efficiency", hint: "Rushing + receiving touchdowns." },
  passEpa: { label: "Pass EPA/att", unit: "EPA/att", total: false, ratio: true, group: "Passing", hint: "Expected points added per pass attempt.", pos: ["QB"] },
  cpoe: { label: "CPOE", unit: "% over exp", total: false, group: "Passing", hint: "Completion % over expected — accuracy after accounting for throw difficulty.", pos: ["QB"] },
  xfp: { label: "Expected pts", unit: "xFP/g", total: false, group: "Next Gen", hint: "What his targets, carries and field spots are usually worth. Above his real points = due for more." },
  sep: { label: "Separation", unit: "yds open", total: false, group: "Next Gen", hint: "Next Gen Stats: average yards of space at the catch point. How open he gets.", pos: ["WR", "TE", "RB"] },
  yacoe: { label: "YAC over exp", unit: "yds/rec", total: false, group: "Next Gen", hint: "Next Gen Stats: yards after catch beyond what's expected per catch.", pos: ["WR", "TE", "RB"] },
  ryoe: { label: "Rush yds over exp", unit: "yds/car", total: false, group: "Next Gen", hint: "Next Gen Stats: rushing yards beyond what the blocking and defense gave him, per carry.", pos: ["RB", "QB"] },
  adot: { label: "Avg depth", unit: "aDOT", total: false, group: "Next Gen", hint: "Average depth of target — how far downfield he's thrown to.", pos: ["WR", "TE", "RB"] },
  yacoAtt: { label: "Yds after contact", unit: "yds/car", total: false, ratio: true, group: "Next Gen", hint: "Pro Football Reference: rushing yards after first contact, per carry.", pos: ["RB", "QB"] },
  btk: { label: "Broken tackles", unit: "broken", total: true, group: "Next Gen", hint: "Pro Football Reference: tackles broken on runs and catches." },
  dropRate: { label: "Drop %", unit: "% drops", total: false, ratio: true, group: "Next Gen", hint: "Pro Football Reference: drops per target, most drops first. Lower is better.", pos: ["WR", "TE", "RB"] },
  fd: { label: "First downs", unit: "1st downs", total: true, group: "Next Gen", hint: "Rushing + receiving first downs." },
  big20: { label: "20+ yd plays", unit: "big plays", total: true, group: "Next Gen", hint: "Runs and catches of 20+ yards." },
  deepTgt: { label: "Deep targets", unit: "deep tgts", total: true, group: "Deep & scoring", hint: "Targets thrown 20+ yards past the line of scrimmage (nflverse play-by-play).", pos: ["WR", "TE", "RB"] },
  deepRate: { label: "Deep target %", unit: "% deep", total: false, ratio: true, group: "Deep & scoring", hint: "Share of his targets thrown 20+ yards downfield. High = boom weeks; low = steadier PPR volume.", pos: ["WR", "TE", "RB"] },
  deepRec: { label: "Deep catches", unit: "deep rec", total: true, group: "Deep & scoring", hint: "Catches on passes thrown 20+ yards downfield.", pos: ["WR", "TE", "RB"] },
  deepYd: { label: "Deep yards", unit: "deep yds", total: true, group: "Deep & scoring", hint: "Receiving yards on catches thrown 20+ yards downfield.", pos: ["WR", "TE", "RB"] },
  ezTgt: { label: "End-zone targets", unit: "EZ tgts", total: true, group: "Deep & scoring", hint: "Targets thrown into the end zone — the most touchdown-heavy look a receiver gets.", pos: ["WR", "TE", "RB"] },
  uay: { label: "Air yds not caught", unit: "air yds", total: true, group: "Deep & scoring", hint: "Air yards on his targets that fell incomplete. Lots of these = he's getting the looks; if the catches come, the points follow.", pos: ["WR", "TE", "RB"] },
  tgt3d: { label: "Third-down targets", unit: "3rd-down tgts", total: true, group: "Deep & scoring", hint: "Targets on third down — who the offense trusts when it needs a conversion.", pos: ["WR", "TE", "RB"] },
  hvt: { label: "High-value touches", unit: "HVT", total: true, group: "Deep & scoring", hint: "Targets plus carries inside the 10 — the touches worth the most fantasy points for a running back.", pos: ["RB"] },
  deepAttRate: { label: "Deep throw %", unit: "% deep", total: false, ratio: true, group: "Passing", hint: "Share of his pass attempts thrown 20+ yards downfield.", pos: ["QB"] },
  scr: { label: "Scrambles", unit: "scrambles", total: true, group: "Passing", hint: "Called passes he turned into runs — free rushing yards for fantasy.", pos: ["QB"] },
};
const LEADER_TOTAL: LeaderStat[] = (Object.keys(LEADER_META) as LeaderStat[]).filter((k) => LEADER_META[k].total);

const nz = (v: number | null | undefined) => (v === null || v === undefined ? null : v);
/** Ratio stats: [numerator, denominator] for one game (null when missing). */
const xv = (x: UsageWeek, k: string) => { const v = x.x?.[k]; return typeof v === "number" && Number.isFinite(v) ? v : null; };
const xsum = (x: UsageWeek, ...ks: string[]) => { const v = ks.map((k) => xv(x, k)); return v.every((n) => n === null) ? null : v.reduce<number>((a, n) => a + (n ?? 0), 0); };
/** One play-by-play stat (extra.adv) for a player-week; null when the week has no play-by-play record. */
function advAt(intel: LabIntel | null | undefined, id: string, k: string, w: number): number | null {
  const v = intel?.extra?.[id]?.adv?.[k]?.[String(w)];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function ratioParts(x: UsageWeek, stat: LeaderStat, intel?: LabIntel, id?: string): [number, number] | null {
  const tgt = x.tgt ?? 0, touch = x.car + tgt;
  const yds = (x.recYd ?? null) === null && (x.rushYd ?? null) === null ? null : (x.recYd ?? 0) + (x.rushYd ?? 0);
  switch (stat) {
    case "pprTouch": return touch ? [x.ppr, touch] : null;
    case "ydsTouch": return yds === null || !touch ? null : [yds, touch];
    case "ydsTgt": return nz(x.recYd) === null || !tgt ? null : [x.recYd!, tgt];
    case "ypc": return nz(x.rushYd) === null || !x.car ? null : [x.rushYd!, x.car];
    case "catch": return nz(x.rec) === null || !tgt ? null : [x.rec! * 100, tgt];
    case "recEpa": return nz(x.recEpa) === null || !tgt ? null : [x.recEpa!, tgt];
    case "rushEpa": return nz(x.rushEpa) === null || !x.car ? null : [x.rushEpa!, x.car];
    case "passEpa": return nz(x.passEpa) === null || !x.att ? null : [x.passEpa!, x.att!];
    case "yacoAtt": return xv(x, "yaco") === null || !x.car ? null : [xv(x, "yaco")!, x.car];
    case "dropRate": return xv(x, "drops") === null || !tgt ? null : [xv(x, "drops")! * 100, tgt];
    case "deepRate": { const d = id ? advAt(intel, id, "deepTgt", x.w) : null; return d === null || !tgt ? null : [Math.min(d, tgt) * 100, tgt]; }
    case "deepAttRate": { const d = id ? advAt(intel, id, "deepAtt", x.w) : null; return d === null || !x.att ? null : [Math.min(d, x.att) * 100, x.att]; }
    default: return null;
  }
}

function statFor(intel: LabIntel, id: string, x: UsageWeek, stat: LeaderStat): number | null {
  switch (stat) {
    case "tgt": return x.tgt;
    case "tgtShare": return x.tgtShare === null ? null : x.tgtShare * 100;
    case "air": return x.air === null ? null : x.air * 100;
    case "wopr": return nz(x.wopr);
    case "car": return x.car;
    case "carShare": return x.carShare === null ? null : x.carShare * 100;
    case "touches": return x.car + (x.tgt ?? 0);
    case "rz": return extraTouches(intel, id, "rz", x.w);
    case "gl": return extraTouches(intel, id, "gl", x.w);
    case "snap": return snapPct(intel, id, x.w);
    case "ppr": return x.ppr;
    case "explosive": return nz(x.explosive);
    case "tds": return nz(x.tds);
    case "cpoe": return nz(x.cpoe);
    case "xfp": case "sep": case "yacoe": case "ryoe": case "adot": return xv(x, stat);
    case "btk": return xsum(x, "rec_btk", "rush_btk");
    case "fd": return xsum(x, "rec_fd", "rush_fd");
    case "big20": return xsum(x, "rec_20", "rush_20");
    case "deepTgt": case "deepRec": case "deepYd": case "ezTgt": case "uay": case "tgt3d": case "scr": return advAt(intel, id, stat, x.w);
    case "hvt": return intel.extra?.[id] ? (x.tgt ?? 0) + (advAt(intel, id, "in10", x.w) ?? 0) : null;
    default: { const r = ratioParts(x, stat, intel, id); return r ? r[0] / r[1] : null; }
  }
}

/** Minimum volume in the window before a rate stat can rank. */
function enoughVolume(list: UsageWeek[], stat: LeaderStat): boolean {
  const g = list.length;
  const sum = (f: (x: UsageWeek) => number) => list.reduce((a, x) => a + f(x), 0);
  switch (stat) {
    case "ydsTgt": case "catch": case "recEpa": return sum((x) => x.tgt ?? 0) >= 3 * g;
    case "ypc": case "rushEpa": return sum((x) => x.car) >= 6 * g;
    case "pprTouch": case "ydsTouch": return sum((x) => x.car + (x.tgt ?? 0)) >= 5 * g;
    case "passEpa": case "cpoe": return sum((x) => x.att ?? 0) >= 15 * g;
    case "yacoAtt": return sum((x) => x.car) >= 6 * g;
    case "dropRate": case "sep": case "adot": case "yacoe": case "deepRate": return sum((x) => x.tgt ?? 0) >= 3 * g;
    case "deepAttRate": return sum((x) => x.att ?? 0) >= 15 * g;
    case "ryoe": return sum((x) => x.car) >= 6 * g;
    default: return true;
  }
}

function windowList(intel: LabIntel, id: string, win: LeaderWindow) {
  const u = [...(intel.usage[id] ?? [])].sort((a, b) => b.w - a.w);
  const list = win === 0 ? u : win === 1 ? u.filter((x) => x.w === intel.lastWeek) : u.slice(0, 3);
  return { u, list };
}

function windowValue(intel: LabIntel, id: string, list: UsageWeek[], stat: LeaderStat): { per: number; total: number; games: number } | null {
  if (!list.length || !enoughVolume(list, stat)) return null;
  if (LEADER_META[stat].ratio) {
    let n = 0, d = 0, g = 0;
    for (const x of list) { const r = ratioParts(x, stat, intel, id); if (r) { n += r[0]; d += r[1]; g++; } }
    return d > 0 ? { per: n / d, total: n / d, games: g } : null;
  }
  const vals = list.map((x) => statFor(intel, id, x, stat)).filter((v): v is number => v !== null);
  if (!vals.length) return null;
  const sum = vals.reduce((a, b) => a + b, 0);
  return { per: sum / vals.length, total: sum, games: vals.length };
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const fmtVal = (stat: LeaderStat, n: number) => (LEADER_META[stat].ratio || stat === "wopr" ? (Math.abs(n) < 10 ? round2(n) : round1(n)) : round1(n));

/**
 * Leaders over a window. Totals for counting stats, averages for shares,
 * sum-ratios for rate stats (with a minimum-volume gate).
 * Trend = per-game over the window minus the season per-game.
 */
export function leaders(players: LabPlayer[], intel: LabIntel | null, stat: LeaderStat, window: LeaderWindow | "week" | "season" = 0, pos = "ALL"): LeaderRow[] {
  if (!intel) return [];
  const win: LeaderWindow = window === "week" ? 1 : window === "season" ? 0 : window;
  const total = LEADER_TOTAL.includes(stat);
  const allowed = LEADER_META[stat].pos;
  const rows: LeaderRow[] = [];
  for (const p of players) {
    if (!(SKILL as readonly string[]).includes(p.pos) || (pos !== "ALL" && p.pos !== pos)) continue;
    if (allowed && !allowed.includes(p.pos)) continue;
    const { u, list } = windowList(intel, p.id, win);
    const w = windowValue(intel, p.id, list, stat);
    if (!w) continue;
    const s = win === 0 ? null : windowValue(intel, p.id, u, stat);
    const value = total ? w.total : w.per;
    if (!LEADER_META[stat].ratio && !["cpoe", "yacoe", "ryoe"].includes(stat) && value <= 0) continue;
    rows.push({ player: p, value: fmtVal(stat, value), perGame: fmtVal(stat, w.per), games: w.games, trend: s === null ? null : fmtVal(stat, w.per - s.per), ppg: round1(avg(list.map((x) => x.ppr)) ?? 0) });
  }
  return rows.sort((a, b) => b.value - a.value).slice(0, 50);
}

export interface ComboRow { player: LabPlayer; score: number; parts: { stat: LeaderStat; value: number; pct: number }[]; games: number; ppg: number | null }

/**
 * Cross several stats: each stat becomes a percentile among the eligible
 * players (per game for counting stats), and the combo score is the average
 * percentile (0-100). Players missing any chosen stat don't rank.
 */
export function comboLeaders(players: LabPlayer[], intel: LabIntel | null, stats: LeaderStat[], window: LeaderWindow = 0, pos = "ALL"): ComboRow[] {
  if (!intel || !stats.length) return [];
  const per = new Map<string, { p: LabPlayer; vals: Map<LeaderStat, number>; games: number; ppg: number | null }>();
  for (const p of players) {
    if (!(SKILL as readonly string[]).includes(p.pos) || (pos !== "ALL" && p.pos !== pos)) continue;
    const { list } = windowList(intel, p.id, window);
    if (!list.length) continue;
    const vals = new Map<LeaderStat, number>();
    let ok = true;
    for (const s of stats) {
      const allowed = LEADER_META[s].pos;
      const w = allowed && !allowed.includes(p.pos) ? null : windowValue(intel, p.id, list, s);
      if (!w) { ok = false; break; }
      vals.set(s, w.per);
    }
    if (ok) per.set(p.id, { p, vals, games: list.length, ppg: round1(avg(list.map((x) => x.ppr)) ?? 0) });
  }
  const entries = [...per.values()];
  const n = entries.length;
  if (!n) return [];
  const pctOf = new Map<string, Map<LeaderStat, number>>();
  for (const s of stats) {
    const sorted = entries.map((e) => e.vals.get(s)!).sort((a, b) => a - b);
    for (const e of entries) {
      const v = e.vals.get(s)!;
      let lo = 0; while (lo < n && sorted[lo]! < v) lo++;
      let hi = lo; while (hi < n && sorted[hi] === v) hi++;
      const pct = n === 1 ? 100 : (((lo + hi - 1) / 2) / (n - 1)) * 100;
      (pctOf.get(e.p.id) ?? pctOf.set(e.p.id, new Map()).get(e.p.id)!).set(s, pct);
    }
  }
  return entries
    .map((e) => {
      const parts = stats.map((s) => ({ stat: s, value: fmtVal(s, e.vals.get(s)!), pct: Math.round(pctOf.get(e.p.id)!.get(s)!) }));
      return { player: e.p, score: round1(parts.reduce((a, b) => a + b.pct, 0) / parts.length), parts, games: e.games, ppg: e.ppg };
    })
    .sort((a, b) => b.score - a.score || (b.ppg ?? 0) - (a.ppg ?? 0))
    .slice(0, 50);
}

export const COMBO_PRESETS: { label: string; stats: LeaderStat[]; hint: string }[] = [
  { label: "Volume", stats: ["tgtShare", "snap"], hint: "On the field and getting looks." },
  { label: "Alpha WR", stats: ["wopr", "air", "rz"], hint: "Earns targets, deep looks and scoring chances." },
  { label: "Deep threat", stats: ["deepRate", "deepTgt", "air"], hint: "Gets the downfield shots — boom-week upside." },
  { label: "TD upside", stats: ["ezTgt", "rz", "deepTgt"], hint: "End-zone and red-zone looks plus deep shots." },
  { label: "Bellcow", stats: ["carShare", "snap", "gl"], hint: "Owns the backfield, including at the goal line." },
  { label: "Efficient + used", stats: ["touches", "pprTouch"], hint: "Gets the ball and does something with it." },
  { label: "Breakout", stats: ["snap", "ydsTouch", "explosive"], hint: "Playing time plus big-play juice." },
];

/* -------------------------------------------------------------------------- */

function ord(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]!);
}
function cap(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }
export const dash = (v: number | null | undefined, suffix = "") => (v === null || v === undefined || Number.isNaN(v) ? "—" : `${v}${suffix}`);

/* ---------------------------- Defense streaming ---------------------------- */

export interface DefWeekCell {
  week: number; opp: string | null; home: boolean; proj: number | null; source: "projection" | "estimate" | "bye";
  /** 1 = the offense that gives up the most points to defenses (best matchup), of `oppOf`. */
  oppRank?: number | null; oppOf?: number; oppAllowed?: number | null;
  /** D/ST model (src/lib/dst-streams.ts): expected points, box score and what made them. Absent without drive data. */
  model?: number | null; expected?: DstExpected | null; parts?: DstPointParts | null; venue?: KickVenue | null;
}
export interface DefStreamRow { team: string; player: LabPlayer; ppg: number; cells: DefWeekCell[]; window: number }

/** The number a defense board ranks and shows for one week: the model when it has data, else the projection/estimate. */
export const defCellPoints = (c: DefWeekCell) => (c.model ?? c.proj);

/**
 * Every defense, week by week. With season play-by-play loaded, every week uses
 * the D/ST model (sacks, takeaways, return TDs, points and yards allowed, scored
 * with league rules); the current week's official projection stays on the cell
 * as `proj`. Without it, the current week uses the projection and later weeks
 * blend the defense's own scoring with what the opponent gives up to defenses.
 */
export function defenseStreams(players: LabPlayer[], intel: LabIntel | null, fromWeek: number, weeks: number, windowSize = 3, rules?: ScoringRules, counted?: number[]): DefStreamRow[] {
  const defs = players.filter((p) => p.pos === "DEF" && p.team);
  const given = new Map((intel?.allowed ?? []).filter((a) => a.pos === "DEF" && a.season !== null).map((a) => [a.team, a.last3 !== null ? a.season! * 0.6 + a.last3 * 0.4 : a.season!]));
  const sched = new Map<string, { opp: string; home: boolean }>();
  for (const g of intel?.games ?? []) {
    sched.set(`${g.home}|${g.week}`, { opp: g.away, home: true });
    sched.set(`${g.away}|${g.week}`, { opp: g.home, home: false });
  }
  const span = Array.from({ length: weeks }, (_, i) => fromWeek + i);
  const oppOrder = [...given.entries()].sort((a, b) => b[1] - a[1]);
  const oppRank = new Map(oppOrder.map(([t], i) => [t, i + 1]));
  const oppOf = oppOrder.length;
  const withOpp = (c: DefWeekCell): DefWeekCell => (c.opp ? { ...c, oppRank: oppRank.get(c.opp) ?? null, oppOf, oppAllowed: given.has(c.opp) ? round1(given.get(c.opp)!) : null } : c);
  const useModel = !!intel?.teams;
  const scoringRules = rules ?? DEFAULT_SCORING;
  const inWindow = new Set(counted ?? span.slice(0, windowSize));
  const rows = defs.map((p) => {
    const model = useModel ? new Map(dstWeeks(intel!.teams, p.team, span, fromWeek, intel!.games, intel!.odds, intel!.weather, scoringRules).map((c) => [c.week, c])) : null;
    const cells: DefWeekCell[] = span.map((week) => withOpp((() => {
      const s = sched.get(`${p.team}|${week}`);
      if (!s) return { week, opp: null, home: false, proj: null, source: "bye" } as DefWeekCell;
      const m = model?.get(week);
      const extra = m && m.points !== null ? { model: m.points, expected: m.expected, parts: m.parts, venue: m.venue } : {};
      if (week === fromWeek && p.week > 0) return { week, opp: s.opp, home: s.home, proj: round1(p.week), source: "projection", ...extra } as DefWeekCell;
      const allowedByOpp = given.get(s.opp);
      if (allowedByOpp === undefined || !p.games) return { week, opp: s.opp, home: s.home, proj: null, source: "estimate", ...extra } as DefWeekCell;
      return { week, opp: s.opp, home: s.home, proj: round1(p.ppg * 0.5 + allowedByOpp * 0.5 + (s.home ? 0.4 : -0.4)), source: "estimate", ...extra } as DefWeekCell;
    })()));
    const win = cells.filter((c) => inWindow.has(c.week)).map((c) => defCellPoints(c) ?? 0);
    return { team: p.team, player: p, ppg: round1(p.ppg), cells, window: round1(win.reduce((a, b) => a + b, 0)) };
  });
  return rows;
}
