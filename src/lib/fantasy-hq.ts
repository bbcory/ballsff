import { tradeCallWhy } from "./trade-target-story";
import { packageValue } from "./trade-engine";
/**
 * Pure math for the private Fantasy HQ. Client-safe: the server ships the lab
 * board plus schedule extras, and every grade, simulation and suggestion is
 * computed here.
 */
import { bestLineup, findPackages, type LabAsset, type LabBoard } from "./trade-lab";

export interface NflSlot { opp: string; home: boolean; kickoff: string | null }
export interface HqExtras {
  myTeamId: string | null;
  weeks: number[];
  /** nfl[team][week] — missing week = bye. */
  nfl: Record<string, Record<number, NflSlot>>;
  /** `${opp}:${pos}` → 1 (easy) – 10 (hard). */
  grades: Record<string, number>;
  schedule: { week: number; home: string; away: string; playoff: boolean }[];
  waiver: Record<string, { priority: number | null; faab: number }>;
  news: { headline: string; url: string | null; at: string | null; playerIds: string[]; severity: string | null }[];
  /** Per asset: snap %, red-zone / goal-line touches (season + last week), ESPN start/roster %. Missing = no data. */
  usage?: Record<string, { snap: number | null; rz: number; rzLast: number; gl: number; glLast: number; started: number | null; rostered: number | null }>;
  /** This week's game environment per NFL team. */
  env?: Record<string, { implied: number | null; spread: number | null; total: number | null; windMph: number | null; precipPct: number | null; dome: boolean }>;
}

/** Short weather/script flag for a team this week, or null when nothing notable. */
export function envFlag(extras: HqExtras, team: string): string | null {
  const e = extras.env?.[team];
  if (!e) return null;
  const f: string[] = [];
  if (!e.dome && (e.windMph ?? 0) >= 15) f.push(`${Math.round(e.windMph!)} mph wind`);
  if (!e.dome && (e.precipPct ?? 0) >= 50) f.push(`${Math.round(e.precipPct!)}% rain`);
  if (e.spread !== null && Math.abs(e.spread) >= 7) f.push(e.spread < 0 ? `favored by ${Math.abs(e.spread)}` : `${e.spread}-pt underdog`);
  return f.length ? f.join(" · ") : null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/* ------------------------------- Grades ---------------------------------- */

const LETTERS: [number, string][] = [[93, "A+"], [85, "A"], [78, "A-"], [72, "B+"], [65, "B"], [58, "B-"], [52, "C+"], [45, "C"], [38, "C-"], [30, "D+"], [22, "D"], [0, "F"]];
/** 0–100 score → letter grade. */
export function letter(score: number) {
  return LETTERS.find(([min]) => score >= min)![1];
}
/** Tone for any 0–100 score: good / ok / bad. */
export function tone(score: number): "good" | "ok" | "bad" {
  return score >= 65 ? "good" : score >= 40 ? "ok" : "bad";
}
/** Defense grade 1 (easy) – 10 (hard) → 0–100 matchup score (higher = easier). */
export function matchupScore(grade: number | null | undefined) {
  if (grade === null || grade === undefined) return 50;
  return Math.round(((10 - grade) / 9) * 100);
}
/** Projection multiplier for a matchup: easiest ≈ +13%, hardest ≈ −13%. */
export function matchupFactor(grade: number | null | undefined) {
  if (grade === null || grade === undefined) return 1;
  return 1 + (5.5 - grade) * 0.029;
}

/* --------------------------- Weekly projections --------------------------- */

export function weekSlot(extras: HqExtras, nflTeam: string, week: number): NflSlot | null {
  return extras.nfl[nflTeam]?.[week] ?? null;
}

/** Projection for a given week: 0 on bye, matchup-adjusted beyond this week. */
export function weekProjection(a: LabAsset, week: number, board: LabBoard, extras: HqExtras) {
  if (a.kind === "pick") return 0;
  const slot = weekSlot(extras, a.nflTeam, week);
  const known = Object.keys(extras.nfl).length > 0;
  if (known && !slot) return 0;
  const base = a.byWeek[week] ?? a.weekly;
  if (week <= board.week || !slot) return round1(base);
  return round1(base * matchupFactor(extras.grades[`${slot.opp}:${a.position}`]));
}

export interface PlayoffCell { week: number; opp: string | null; home: boolean; grade: number | null; score: number; proj: number }
export function playoffRow(a: LabAsset, board: LabBoard, extras: HqExtras) {
  const cells: PlayoffCell[] = board.playoffWeeks.map((week) => {
    const slot = weekSlot(extras, a.nflTeam, week);
    const grade = slot ? extras.grades[`${slot.opp}:${a.position}`] ?? null : null;
    return { week, opp: slot?.opp ?? null, home: slot?.home ?? false, grade, score: slot ? matchupScore(grade) : 0, proj: weekProjection(a, week, board, extras) };
  });
  const played = cells.filter((c) => c.opp);
  return {
    cells,
    total: round1(cells.reduce((s, c) => s + c.proj, 0)),
    schedule: played.length ? Math.round(played.reduce((s, c) => s + c.score, 0) / played.length) : 0,
  };
}

/**
 * Playoff outlook blending talent and schedule: projected playoff points,
 * nudged up to ±20% by schedule ease (0-100). An easy slate can't lift a
 * weak player past a clearly better one.
 */
export function playoffStrength(po: { total: number; schedule: number }): number {
  return round1(po.total * (0.8 + 0.4 * (po.schedule / 100)));
}

/* ------------------------------ Team report ------------------------------ */

const GROUPS = ["QB", "RB", "WR", "TE", "FLEX", "K", "DEF"] as const;
export type Group = (typeof GROUPS)[number];

export function rosterOf(board: LabBoard, teamId: string) {
  return board.assets.filter((a) => a.teamId === teamId && a.kind === "player");
}

function lineupBy(roster: LabAsset[], board: LabBoard, pts: (a: LabAsset) => number) {
  return bestLineup(roster.map((a) => ({ id: a.id, position: a.position, points: pts(a) })), board.slots);
}

/** Slot-group points for a team's best lineup. */
function groupPoints(roster: LabAsset[], board: LabBoard, pts: (a: LabAsset) => number) {
  const out: Record<string, number> = {};
  for (const s of lineupBy(roster, board, pts).starters) {
    const g = ["FLEX", "WRRB", "WRTE", "SUPERFLEX", "OP"].includes(s.slot) ? "FLEX" : s.slot;
    out[g] = (out[g] ?? 0) + s.points;
  }
  return out;
}

export interface GroupGrade { group: Group; points: number; avg: number; best: number; score: number; letter: string; diff: number }
export interface TeamReport { teamId: string; overall: number; letter: string; starters: number; depth: number; playoff: number; groups: GroupGrade[]; weekly: number }

/** Grade every team at once so each is compared against the league. */
export function leagueReports(board: LabBoard, extras: HqExtras): Map<string, TeamReport> {
  const teams = board.teams;
  const weekly = (a: LabAsset) => a.weekly;
  const per = teams.map((t) => {
    const roster = rosterOf(board, t.id);
    const lineup = lineupBy(roster, board, weekly);
    const starterIds = new Set(lineup.starters.map((s) => s.id));
    const bench = roster.filter((a) => !starterIds.has(a.id)).sort((a, b) => b.value - a.value).slice(0, 4);
    const playoffPts = board.playoffWeeks.reduce((s, w) => s + lineupBy(roster, board, (a) => weekProjection(a, w, board, extras)).total, 0);
    return { id: t.id, groups: groupPoints(roster, board, weekly), total: lineup.total, depth: bench.reduce((s, a) => s + a.weekly, 0), playoffPts };
  });
  const scale = (v: number, all: number[]) => {
    const min = Math.min(...all), max = Math.max(...all);
    return max - min < 0.01 ? 50 : Math.round(((v - min) / (max - min)) * 100);
  };
  const out = new Map<string, TeamReport>();
  for (const p of per) {
    const groups: GroupGrade[] = GROUPS.filter((g) => per.some((x) => (x.groups[g] ?? 0) > 0)).map((g) => {
      const all = per.map((x) => x.groups[g] ?? 0);
      const points = p.groups[g] ?? 0;
      const avg = all.reduce((a, b) => a + b, 0) / all.length;
      const score = scale(points, all);
      return { group: g, points: round1(points), avg: round1(avg), best: round1(Math.max(...all)), score, letter: letter(score), diff: round1(points - avg) };
    });
    const starters = scale(p.total, per.map((x) => x.total));
    const depth = scale(p.depth, per.map((x) => x.depth));
    const playoff = scale(p.playoffPts, per.map((x) => x.playoffPts));
    const overall = Math.round(starters * 0.6 + playoff * 0.25 + depth * 0.15);
    out.set(p.id, { teamId: p.id, overall, letter: letter(overall), starters, depth, playoff, groups, weekly: round1(p.total) });
  }
  return out;
}

/** Plain-language strengths and holes from a report. */
export function teamTakeaways(r: TeamReport) {
  const sorted = [...r.groups].sort((a, b) => a.diff - b.diff);
  const holes = sorted.filter((g) => g.diff < -1).slice(0, 2).map((g) => `${g.group} is ${Math.abs(g.diff)} pts/wk below league average.`);
  const strengths = sorted.reverse().filter((g) => g.diff > 1).slice(0, 2).map((g) => `${g.group} is ${g.diff} pts/wk above league average.`);
  return { holes, strengths };
}

/** Buy / sell / hold call for one player. */
export function tradeCall(a: LabAsset): { call: "Sell high" | "Buy low" | "Hold" | "Sell" ; why: string } {
  const call = a.signal === "sell-high" ? "Sell high" : a.signal === "buy-low" ? "Buy low" : a.trend === "down" && a.injuryRisk !== "low" ? "Sell" : "Hold";
  return { call, why: tradeCallWhy(a, call) };
}

/* --------------------------- Lineup & waivers ----------------------------- */

/** Weekly starting-lineup points gained by adding `add` (and optionally removing `drop`). */
export function lineupGain(roster: LabAsset[], board: LabBoard, add: LabAsset[], drop: string[] = [], pts: (a: LabAsset) => number = (a) => a.weekly) {
  const before = lineupBy(roster, board, pts).total;
  const after = lineupBy([...roster.filter((a) => !drop.includes(a.id)), ...add], board, pts).total;
  return round1(after - before);
}

/** Lowest-value bench player — the natural drop. */
export function dropCandidate(roster: LabAsset[], board: LabBoard) {
  const starters = new Set(lineupBy(roster, board, (a) => a.weekly).starters.map((s) => s.id));
  return [...roster].filter((a) => !starters.has(a.id)).sort((a, b) => a.value - b.value)[0] ?? null;
}

/** Suggested FAAB range from weekly lineup gain and remaining budget. */
export function faabRange(gain: number, budget: number, weeksLeft: number) {
  if (gain <= 0 || budget <= 0) return { low: 0, high: 0 };
  const weight = Math.min(1, gain / 6) * Math.min(1, Math.max(0.3, weeksLeft / 10));
  return { low: Math.max(0, Math.round(budget * weight * 0.12)), high: Math.min(budget, Math.max(1, Math.round(budget * weight * 0.28))) };
}

/** Bench players within `margin` points of a starter — close start/sit calls. */
export function closeCalls(roster: LabAsset[], board: LabBoard, pts: (a: LabAsset) => number, margin = 2) {
  const lineup = lineupBy(roster, board, pts);
  const ids = new Set(lineup.starters.map((s) => s.id));
  const bench = roster.filter((a) => !ids.has(a.id) && pts(a) > 0);
  const out: { starter: string; bench: string; gap: number }[] = [];
  for (const s of lineup.starters) {
    const sa = roster.find((a) => a.id === s.id)!;
    for (const b of bench) if (b.position === sa.position && s.points - pts(b) <= margin) out.push({ starter: s.id, bench: b.id, gap: round1(s.points - pts(b)) });
  }
  return { lineup, close: out.sort((a, b) => a.gap - b.gap).slice(0, 6) };
}

/* ------------------------------ Simulation -------------------------------- */

function gauss(rand: () => number) {
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Seeded PRNG so results don't jitter between renders. */
export function seeded(seed = 42) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export interface SimResult {
  teamId: string; playoff: number; title: number; avgWins: number; avgSeed: number; byeOdds: number;
  /** Odds of reaching each playoff round (index 0 = making the field). */
  rounds: number[];
  /** Avg projected lineup points across the fantasy playoff weeks. */
  playoffPower: number;
  playoffPowerRank: number;
  /** Avg remaining regular-season opponent projected lineup (lower = easier). */
  sos: number | null;
  sosRank: number | null;
  finals: number;
}

/** First-round byes for a bracket: none when the field is a power of two (4, 8, 16). */
export function bracketByes(playoffTeams: number) {
  return playoffTeams <= 1 ? 0 : 2 ** Math.ceil(Math.log2(playoffTeams)) - playoffTeams;
}

/**
 * Projected best-lineup points for each team in each remaining week —
 * player byes, injuries and that week's opponent defenses included. Blended
 * 70/30 with the team's normal weekly so one soft matchup can't dominate.
 */
export function weeklyTeamStrength(board: LabBoard, extras: HqExtras): Map<string, Map<number, number>> {
  const last = Math.max(board.week, ...board.playoffWeeks, board.regularWeeks ?? 14);
  const out = new Map<string, Map<number, number>>();
  for (const t of board.teams) {
    const roster = rosterOf(board, t.id);
    const base = lineupBy(roster, board, (a) => a.weekly).total;
    const m = new Map<number, number>();
    for (let w = board.week; w <= last; w++) {
      const wk = lineupBy(roster, board, (a) => weekProjection(a, w, board, extras)).total;
      m.set(w, round1(wk > 0 ? wk * 0.7 + base * 0.3 : base));
    }
    out.set(t.id, m);
  }
  return out;
}

/**
 * Monte Carlo over the remaining regular season, then the real bracket.
 * Each game uses that week's projected lineup for both teams (schedule-aware),
 * and each playoff round uses that playoff week's lineup — so a roster with
 * soft Week 15–17 matchups is credited. Byes only exist when the field isn't
 * a power of two (8-team playoffs have none).
 */
export function simulateSeason(board: LabBoard, extras: HqExtras, strength: Map<string, number>, sims = 3000, sd = 22, weekly?: Map<string, Map<number, number>>): Map<string, SimResult> {
  const rand = seeded(7);
  const teams = board.teams;
  const regEnd = board.regularWeeks ?? Math.min(...(board.playoffWeeks.length ? board.playoffWeeks : [15])) - 1;
  const games = extras.schedule.filter((g) => !g.playoff && g.week >= board.week && g.week <= regEnd);
  const n = Math.min(board.playoffTeams, teams.length);
  const byes = bracketByes(n);
  const pWeeks = [...board.playoffWeeks].sort((a, b) => a - b);
  const totalRounds = Math.max(1, Math.ceil(Math.log2(Math.max(2, n))));
  const mean = (id: string, w: number) => weekly?.get(id)?.get(w) ?? strength.get(id) ?? 100;
  const tally = new Map(teams.map((t) => [t.id, { playoff: 0, title: 0, wins: 0, seed: 0, bye: 0, rounds: new Array(totalRounds + 1).fill(0) as number[] }]));
  const draw = (id: string, w: number) => mean(id, w) + gauss(rand) * sd;
  const ids = teams.map((t) => t.id);
  for (let i = 0; i < sims; i++) {
    const wins = new Map(teams.map((t) => [t.id, t.wins + t.ties * 0.5]));
    const pf = new Map(teams.map((t) => [t.id, t.pointsFor]));
    for (const g of games) {
      const h = draw(g.home, g.week), a = draw(g.away, g.week);
      pf.set(g.home, (pf.get(g.home) ?? 0) + h); pf.set(g.away, (pf.get(g.away) ?? 0) + a);
      const w = h >= a ? g.home : g.away;
      wins.set(w, (wins.get(w) ?? 0) + 1);
    }
    const order = [...ids].sort((x, y) => (wins.get(y)! - wins.get(x)!) || (pf.get(y)! - pf.get(x)!));
    const seedOf = new Map(order.map((id, idx) => [id, idx]));
    order.forEach((id, idx) => { const t = tally.get(id)!; t.wins += wins.get(id)!; t.seed += idx + 1; if (idx < n) { t.playoff++; t.rounds[0]!++; } if (idx < byes) t.bye++; });
    let waiting = order.slice(0, byes);
    let field = order.slice(byes, n);
    let round = 0;
    while (field.length + waiting.length > 1) {
      const w = pWeeks[round] ?? pWeeks[pWeeks.length - 1] ?? regEnd + 1 + round;
      const next: string[] = [];
      const f = [...field];
      while (f.length > 1) { const hi = f.shift()!, lo = f.pop()!; next.push(draw(hi, w) >= draw(lo, w) ? hi : lo); }
      if (f.length) next.push(f[0]!);
      field = [...waiting, ...next].sort((a, b) => seedOf.get(a)! - seedOf.get(b)!);
      waiting = [];
      round++;
      for (const id of field) { const r = tally.get(id)!.rounds; if (round < r.length) r[round]!++; }
    }
    if (field[0]) tally.get(field[0])!.title++;
  }
  // Playoff power + remaining schedule, ranked across the league.
  const power = new Map(ids.map((id) => [id, pWeeks.length ? pWeeks.reduce((s, w) => s + mean(id, w), 0) / pWeeks.length : mean(id, board.week)]));
  const sos = new Map(ids.map((id) => {
    const opp = games.filter((g) => g.home === id || g.away === id).map((g) => mean(g.home === id ? g.away : g.home, g.week));
    return [id, opp.length ? opp.reduce((a, b) => a + b, 0) / opp.length : null] as const;
  }));
  const powerRank = new Map([...power].sort((a, b) => b[1] - a[1]).map(([id], i) => [id, i + 1]));
  const sosRank = new Map([...sos].filter(([, v]) => v !== null).sort((a, b) => a[1]! - b[1]!).map(([id], i) => [id, i + 1]));
  const pct = (v: number) => round1((v / sims) * 100);
  return new Map([...tally].map(([id, t]) => [id, {
    teamId: id, playoff: pct(t.playoff), title: pct(t.title),
    avgWins: round1(t.wins / sims), avgSeed: round1(t.seed / sims), byeOdds: pct(t.bye),
    rounds: t.rounds.map(pct), finals: pct(t.rounds[totalRounds - 1] ?? 0),
    playoffPower: round1(power.get(id)!), playoffPowerRank: powerRank.get(id)!,
    sos: sos.get(id) === null ? null : round1(sos.get(id)!), sosRank: sosRank.get(id) ?? null,
  }]));
}

/** Win chance for one matchup from projected totals. */
export function matchupWinChance(mine: number, theirs: number, sd = 20) {
  const z = (mine - theirs) / (sd * Math.SQRT2);
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return round1(((z >= 0 ? (1 + y) / 2 : (1 - y) / 2)) * 100);
}

/** Remaining strength of schedule: average opponent weekly strength. */
export function strengthOfSchedule(teamId: string, board: LabBoard, extras: HqExtras, strength: Map<string, number>) {
  const opps = extras.schedule.filter((g) => !g.playoff && (g.home === teamId || g.away === teamId)).map((g) => (g.home === teamId ? g.away : g.home));
  if (!opps.length) return null;
  return round1(opps.reduce((s, id) => s + (strength.get(id) ?? 0), 0) / opps.length);
}

/* ------------------------------ Trades ----------------------------------- */

export interface TradeIdea { partnerId: string; get: string[]; give: string[]; myGain: number; theirGain: number; valueGap: number }

/**
 * Realistic deals that improve my weekly lineup while the partner gets at
 * least ~95% of the value back and doesn't lose much lineup strength.
 */
export function bestTradesFor(board: LabBoard, myId: string, limit = 12): TradeIdea[] {
  const mine = rosterOf(board, myId);
  const ideas: TradeIdea[] = [];
  for (const t of board.teams) {
    if (t.id === myId) continue;
    const theirs = rosterOf(board, t.id);
    for (const target of theirs) {
      if (target.position === "K" || target.position === "DEF") continue; // stream these off waivers
      const gainIfAdd = lineupGain(mine, board, [target]);
      if (gainIfAdd < 1) continue;
      const pool = mine.filter((a) => a.value < target.value * 1.3 && a.position !== "K" && a.position !== "DEF").map((a) => ({ id: a.id, value: a.value }));
      for (const pkg of findPackages(target.value, pool, 3)) {
        const give = pkg.ids;
        const giveAssets = mine.filter((a) => give.includes(a.id));
        const myGain = lineupGain(mine, board, [target], give);
        const theirGain = lineupGain(theirs, board, giveAssets, [target.id]);
        // Same consolidation-aware package math as every calculator.
        const got = packageValue(giveAssets.map((a) => a.value), target.value);
        if (myGain < 0.8 || got < target.value * 0.95 || theirGain < -2.5) continue;
        ideas.push({ partnerId: t.id, get: [target.id], give, myGain, theirGain, valueGap: got - target.value });
        break;
      }
    }
  }
  return ideas.sort((a, b) => b.myGain - a.myGain).slice(0, limit);
}

/* ------------------------------ Tiers ------------------------------------ */

/** Break a position into tiers where value drops by more than `gap` share. */
export function tiers(assets: LabAsset[], gap = 0.12) {
  const sorted = [...assets].sort((a, b) => b.value - a.value);
  const out: LabAsset[][] = [];
  for (const a of sorted) {
    const cur = out[out.length - 1];
    if (!cur || (cur[cur.length - 1]!.value - a.value) / Math.max(1, cur[cur.length - 1]!.value) > gap) out.push([a]);
    else cur.push(a);
  }
  return out;
}

/* --------------------------- Since last visit ----------------------------- */

export type Snapshot = Record<string, { v: number; w: number; i: string }>;
export function snapshotOf(assets: LabAsset[]): Snapshot {
  return Object.fromEntries(assets.filter((a) => a.kind !== "pick").map((a) => [a.id, { v: a.value, w: a.weekly, i: a.injury }]));
}
export function changesSince(prev: Snapshot | null, assets: LabAsset[], ids: Set<string>) {
  if (!prev) return [];
  const out: { id: string; kind: "injury" | "value" | "projection"; text: string; delta: number }[] = [];
  for (const a of assets) {
    if (!ids.has(a.id)) continue;
    const p = prev[a.id];
    if (!p) continue;
    if (p.i !== a.injury) out.push({ id: a.id, kind: "injury", text: `${a.name}: ${p.i || "Healthy"} → ${a.injury || "Healthy"}`, delta: 0 });
    const dv = a.value - p.v;
    if (Math.abs(dv) >= Math.max(150, p.v * 0.08)) out.push({ id: a.id, kind: "value", text: `${a.name} value ${dv > 0 ? "up" : "down"} ${Math.abs(dv)}`, delta: dv });
    const dw = round1(a.weekly - p.w);
    if (Math.abs(dw) >= 1.5) out.push({ id: a.id, kind: "projection", text: `${a.name} projection ${dw > 0 ? "+" : ""}${dw} pts/wk`, delta: dw });
  }
  return out.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

/* ------------------------- Trade title-odds shift ------------------------- */

export interface TradeMove { a: string; b: string; sendA: string[]; sendB: string[]; addA?: string[]; addB?: string[] }
export interface OddsShift { teamId: string; playoffBefore: number; playoffAfter: number; titleBefore: number; titleAfter: number }

/** Same board with the traded players (and what-if free agents) moved to their new teams. */
export function applyTrade(board: LabBoard, d: TradeMove): LabBoard {
  const to = new Map<string, string>();
  d.sendA.forEach((id) => to.set(id, d.b));
  d.sendB.forEach((id) => to.set(id, d.a));
  (d.addA ?? []).forEach((id) => to.set(id, d.a));
  (d.addB ?? []).forEach((id) => to.set(id, d.b));
  return {
    ...board,
    assets: board.assets.map((x) => {
      const t = to.get(x.id);
      return t ? { ...x, teamId: t, kind: x.kind === "fa" ? "player" : x.kind } : x;
    }),
  };
}

/**
 * Title and playoff odds for both teams before and after a deal. Both runs use
 * the same seeded simulation, so the difference is the trade, not noise.
 */
export function tradeOddsShift(board: LabBoard, extras: HqExtras, d: TradeMove, sims = 1500): OddsShift[] {
  const run = (b: LabBoard) => {
    const reports = leagueReports(b, extras);
    const strength = new Map([...reports].map(([id, r]) => [id, r.weekly]));
    return simulateSeason(b, extras, strength, sims, 22, weeklyTeamStrength(b, extras));
  };
  const before = run(board);
  const after = run(applyTrade(board, d));
  return [d.a, d.b].map((teamId) => ({
    teamId,
    playoffBefore: before.get(teamId)?.playoff ?? 0,
    playoffAfter: after.get(teamId)?.playoff ?? 0,
    titleBefore: before.get(teamId)?.title ?? 0,
    titleAfter: after.get(teamId)?.title ?? 0,
  }));
}
