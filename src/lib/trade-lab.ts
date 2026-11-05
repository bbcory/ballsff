/**
 * Pure math for the private admin Trade Lab and Rankings Gap Report.
 * Client-safe: the server ships one valuation board, and every trade,
 * suggestion and lineup comparison is computed from it in the browser.
 */
import { tradeValueGrade, TRADE_SCALE_MAX } from "./trade-scale";
import { packageValue } from "./trade-engine";

export type Trend = "up" | "down" | "flat";
export type MarketSignal = "sell-high" | "buy-low" | null;

export interface LabAsset {
  id: string;
  kind: "player" | "pick" | "fa";
  teamId: string | null;
  name: string;
  position: string;
  nflTeam: string;
  headshot: string | null;
  injury: string;
  /** Lab value on the 0–10,000 trade scale. */
  value: number;
  low: number;
  high: number;
  /** Value earned in the fantasy playoff weeks only. */
  playoffValue: number;
  /** Healthy per-week projection in league scoring. */
  weekly: number;
  /** Projected points by remaining week (0 = bye/out). */
  byWeek: Record<number, number>;
  ppg: number | null;
  trend: Trend;
  usage: number[];
  modelRank: number | null;
  marketRank: number | null;
  signal: MarketSignal;
  injuryRisk: "low" | "medium" | "high";
  /** Rest-of-season matchup ease, 0 (hard) – 100 (easy); 50 = neutral. */
  schedule: number;
  floor?: number | null;
  ceiling?: number | null;
  boomRate?: number | null;
  bustRate?: number | null;
  /** Last five scored games, oldest first. */
  recent?: number[];
  /** Share of his NFL team's recent tracked touches at his position (0–1). */
  roleShare: number | null;
  /** Points he is projected to score across the remaining weeks. */
  expectedPoints: number;
  /** Trade points earned this week alone / later weeks (sum ≈ model value). */
  nowValue?: number;
  rosValue?: number;
  /** Points expected this week. */
  nowPoints?: number;
  /** Talent-aware weekly rate and how much of it still leans on the prior (0–1). */
  talent?: number;
  leeway?: number;
  /** Every context adjustment applied, signed percent. */
  factors?: LabFactor[];
  /** Remaining schedule; rank 1 = easiest of 32 for his position. */
  slate?: LabSlate[];
  /** Rest-of-season schedule rank at his position, 1 = easiest. */
  sosRank?: number | null;
  /** Last season's PPG in league scoring, when he played 6+ games. */
  priorPpg?: number | null;
  /** Our model alone, on the trade scale (before the market anchor). */
  model?: number;
  /** The real-trade market (or consensus rank) on the trade scale; null when unpriced. */
  market?: number | null;
  /** Real production this season on the trade scale; null under 2 games. */
  production?: number | null;
  /** Handcuff value inside `value` (trade scale). */
  insurance?: number;
  /** Share of model value earned in the fantasy playoff weeks (0–1). */
  playoffShare?: number;
  /** Rest-of-season projected points in league scoring. */
  ros?: number;
}

export interface LabTeam {
  id: string;
  name: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst?: number;
  seed: number;
  ownerUserId?: string | null;
}

export interface LabBoard {
  leagueId: string;
  leagueName: string;
  week: number;
  weeksLeft: number;
  playoffWeeks: number[];
  playoffTeams: number;
  slots: { slot: string; count: number }[];
  teams: LabTeam[];
  assets: LabAsset[];
  season?: number;
  regularWeeks?: number;
  deadlineWeek?: number | null;
  waiverType?: string;
  faabBudget?: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Low/likely/high band. Volatility grows with injury risk and a small sample. */
export function confidenceBand(value: number, volatility: number): { low: number; likely: number; high: number } {
  const v = Math.min(0.6, Math.max(0.05, volatility));
  return {
    low: Math.round(value * (1 - v)),
    likely: Math.round(value),
    high: Math.min(TRADE_SCALE_MAX, Math.round(value * (1 + v * 0.8))),
  };
}

/** Recent usage direction from oldest → newest weekly touches. */
export function usageTrend(series: number[]): Trend {
  const s = series.filter((n) => Number.isFinite(n));
  if (s.length < 3) return "flat";
  const half = Math.floor(s.length / 2);
  const early = s.slice(0, half).reduce((a, b) => a + b, 0) / half;
  const late = s.slice(-half).reduce((a, b) => a + b, 0) / half;
  if (early <= 0) return late > 0 ? "up" : "flat";
  const change = (late - early) / early;
  if (change >= 0.15) return "up";
  if (change <= -0.15) return "down";
  return "flat";
}

/** Market rates him clearly above our model → sell high; clearly below → buy low. */
export function marketSignal(modelRank: number | null, marketRank: number | null): MarketSignal {
  if (!modelRank || !marketRank) return null;
  const gap = modelRank - marketRank;
  const rel = Math.abs(gap) / Math.max(modelRank, marketRank);
  if (Math.abs(gap) < 5 || rel < 0.3) return null;
  return gap > 0 ? "sell-high" : "buy-low";
}

/**
 * A pick's worth from the owning team's projected finish. Worst team (seed =
 * teamCount) gets the most; later rounds decay fast.
 */
export function pickValue(round: number, seed: number, teamCount: number, firstRoundTop = 4200): number {
  const n = Math.max(2, teamCount);
  const s = Math.min(n, Math.max(1, seed));
  const slotFactor = 0.7 + 0.6 * ((s - 1) / (n - 1));
  const roundFactor = Math.pow(0.45, Math.max(0, round - 1));
  return Math.round(firstRoundTop * slotFactor * roundFactor);
}

/** Weighted lab value: model leads; market and real production pull it toward reality. */
export function labBlend(model: number, market: number | null, production: number | null): number {
  let total = model * 0.6;
  let weight = 0.6;
  if (market !== null) { total += market * 0.25; weight += 0.25; }
  if (production !== null) { total += production * 0.15; weight += 0.15; }
  return round1(total / weight);
}

/** Playoff weeks count double. Returns the weighted value and the playoff share. */
export function playoffWeighted(byWeek: Record<number, number>, playoffWeeks: number[], multiplier = 2) {
  const set = new Set(playoffWeeks);
  let total = 0;
  let playoff = 0;
  for (const [w, pts] of Object.entries(byWeek)) {
    const weight = set.has(Number(w)) ? multiplier : 1;
    total += pts * weight;
    if (set.has(Number(w))) playoff += pts * weight;
  }
  return { total: round1(total), share: total > 0 ? Math.round((playoff / total) * 100) / 100 : 0 };
}

const FLEX_OK: Record<string, string[]> = {
  FLEX: ["RB", "WR", "TE"],
  WRRB: ["RB", "WR"],
  WRTE: ["WR", "TE"],
  SUPERFLEX: ["QB", "RB", "WR", "TE"],
  OP: ["QB", "RB", "WR", "TE"],
};

/** Best legal lineup by points. Fixed slots first, then flex slots. */
export function bestLineup(players: { id: string; position: string; points: number }[], slots: { slot: string; count: number }[]) {
  const pool = [...players].sort((a, b) => b.points - a.points);
  const used = new Set<string>();
  const starters: { slot: string; id: string; points: number }[] = [];
  const fixed = slots.filter((s) => !FLEX_OK[s.slot] && !["BN", "IR", "BENCH"].includes(s.slot));
  const flex = slots.filter((s) => FLEX_OK[s.slot]);
  for (const s of fixed) {
    for (let i = 0; i < s.count; i += 1) {
      const p = pool.find((x) => !used.has(x.id) && x.position === s.slot);
      if (p) { used.add(p.id); starters.push({ slot: s.slot, id: p.id, points: p.points }); }
    }
  }
  for (const s of flex) {
    for (let i = 0; i < s.count; i += 1) {
      const p = pool.find((x) => !used.has(x.id) && FLEX_OK[s.slot]!.includes(x.position));
      if (p) { used.add(p.id); starters.push({ slot: s.slot, id: p.id, points: p.points }); }
    }
  }
  return { starters, total: round1(starters.reduce((a, b) => a + b.points, 0)) };
}

/** Weekly win chance against a league-average opponent. */
export function weeklyWinChance(myPoints: number, leagueAvg: number, sd = 24): number {
  const z = (myPoints - leagueAvg) / (sd * Math.SQRT2);
  return Math.round(normalCdf(z) * 1000) / 10;
}

function normalCdf(z: number) {
  // Abramowitz–Stegun approximation.
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/** Playoff odds from projected final wins vs the cutoff team's projected wins. */
export function playoffOdds(wins: number, weeksLeft: number, winPct: number, cutoffWins: number): number {
  const p = winPct / 100;
  const mean = wins + weeksLeft * p;
  const sd = Math.max(0.6, Math.sqrt(weeksLeft * p * (1 - p)) + 0.5);
  return Math.round(normalCdf((mean - cutoffWins + 0.25) / sd) * 1000) / 10;
}

/** Weeks where a lineup can't fill every starter slot (byes/injuries). */
export function shortWeeks(
  roster: { id: string; position: string; byWeek: Record<number, number> }[],
  slots: { slot: string; count: number }[],
  weeks: number[],
) {
  const needed = slots.filter((s) => !["BN", "IR", "BENCH"].includes(s.slot)).reduce((a, b) => a + b.count, 0);
  const out: { week: number; filled: number; needed: number }[] = [];
  for (const week of weeks) {
    const live = roster.map((p) => ({ id: p.id, position: p.position, points: p.byWeek[week] ?? 0 })).filter((p) => p.points > 0);
    const filled = bestLineup(live, slots).starters.length;
    if (filled < needed) out.push({ week, filled, needed });
  }
  return out;
}

/** Thin-position premium: losing your only good starter at a spot hurts more. */
export function scarcityPremium(startersBefore: number, startersAfter: number, required: number): number {
  if (required <= 0) return 0;
  const lost = Math.max(0, Math.min(startersBefore, required) - Math.min(startersAfter, required));
  return lost * 0.08;
}

export type LabVerdict = "Fair" | "Slight edge" | "Clear win" | "Lopsided";
export function labVerdict(gapShare: number): LabVerdict {
  if (gapShare <= 0.05) return "Fair";
  if (gapShare <= 0.1) return "Slight edge";
  if (gapShare <= 0.18) return "Clear win";
  return "Lopsided";
}

/** Smallest single add from the winning side's partner that closes the gap. */
export function makeItFair(gap: number, candidates: { id: string; value: number }[]) {
  if (gap <= 0) return null;
  const sorted = [...candidates].filter((c) => c.value > 0).sort((a, b) => Math.abs(a.value - gap) - Math.abs(b.value - gap));
  const best = sorted[0];
  if (!best || best.value > gap * 1.8) return null;
  return best;
}

/** Packages from a roster that land within ±12% of a target's value (1–3 pieces). */
export function findPackages(targetValue: number, roster: { id: string; value: number }[], limit = 5) {
  const pool = roster.filter((r) => r.value > targetValue * 0.08).sort((a, b) => b.value - a.value).slice(0, 14);
  const out: { ids: string[]; value: number; diff: number }[] = [];
  const push = (ids: string[]) => {
    const value = packageValue(ids.map((id) => pool.find((p) => p.id === id)?.value ?? 0), targetValue);
    const diff = (value - targetValue) / Math.max(1, targetValue);
    if (Math.abs(diff) <= 0.12) out.push({ ids, value, diff: Math.round(diff * 1000) / 10 });
  };
  for (let i = 0; i < pool.length; i += 1) {
    push([pool[i]!.id]);
    for (let j = i + 1; j < pool.length; j += 1) {
      push([pool[i]!.id, pool[j]!.id]);
      for (let k = j + 1; k < pool.length; k += 1) push([pool[i]!.id, pool[j]!.id, pool[k]!.id]);
    }
  }
  return out.sort((a, b) => a.ids.length - b.ids.length || Math.abs(a.diff) - Math.abs(b.diff)).slice(0, limit);
}

/** Plain-English one-liner from now vs playoff deltas (positive = team A gains). */
export function timingLine(nameA: string, nameB: string, nowDelta: number, playoffDelta: number): string {
  const now = Math.abs(nowDelta) < 0.5 ? null : nowDelta > 0 ? nameA : nameB;
  const later = Math.abs(playoffDelta) < 0.5 ? null : playoffDelta > 0 ? nameA : nameB;
  const n = Math.abs(Math.round(nowDelta * 10) / 10), q = Math.abs(Math.round(playoffDelta * 10) / 10);
  if (now && later && now !== later) return `${now} wins now (+${n} pts/wk), ${later} wins the playoffs (+${q} pts/wk in weeks 15–17).`;
  if (now && later) return `${now} wins now (+${n}/wk) and in the playoffs (+${q}/wk).`;
  if (now) return `${now} gains ${n} pts/wk now; playoff weeks within ${q}.`;
  if (later) return `Within ${n} pts/wk now; ${later} gains ${q}/wk in the playoffs.`;
  return `Within ${n} pts/wk now and ${q} in the playoffs — pick on fit.`;
}

export { tradeValueGrade };

/* ----------------------------- Deal lenses ----------------------------- */

export type LensKey = "now" | "ros" | "playoffs" | "season";
export interface DealLens { key: LensKey; label: string; hint: string; a: number; b: number; edge: "a" | "b" | null; shareA: number }
type LensAsset = Pick<LabAsset, "value" | "playoffValue" | "nowValue" | "rosValue">;

/**
 * What each side RECEIVES, read through four lenses: this week, rest of
 * season, fantasy playoffs, and overall value. A side wins a lens when it
 * gets more than 8% extra there.
 */
export function dealLenses(recvA: LensAsset[], recvB: LensAsset[]): DealLens[] {
  // Same consolidation-aware package math as every trade calculator.
  const sum = (xs: LensAsset[], f: (x: LensAsset) => number) => packageValue(xs.map((x) => Math.max(0, f(x))));
  const defs: { key: LensKey; label: string; hint: string; f: (x: LensAsset) => number }[] = [
    { key: "now", label: "This week", hint: "Value from the upcoming game only", f: (x) => x.nowValue ?? 0 },
    { key: "ros", label: "Rest of season", hint: "Later regular-season and playoff weeks", f: (x) => x.rosValue ?? x.value },
    { key: "playoffs", label: "Playoffs", hint: "Only your league's fantasy playoff weeks", f: (x) => x.playoffValue },
    { key: "season", label: "Overall", hint: "Full model value with range", f: (x) => x.value },
  ];
  return defs.map((d) => {
    const a = Math.round(sum(recvA, d.f));
    const b = Math.round(sum(recvB, d.f));
    const top = Math.max(a, b);
    const gap = top > 0 ? Math.abs(a - b) / top : 0;
    return { key: d.key, label: d.label, hint: d.hint, a, b, edge: gap <= 0.08 ? null : a > b ? "a" : "b", shareA: a + b > 0 ? Math.round((a / (a + b)) * 100) : 50 };
  });
}

/** Up to `limit` distinct ways to balance a gap from one roster (1–2 pieces, within ±25%). */
export function balanceOptions(gap: number, roster: { id: string; value: number }[], limit = 3) {
  if (gap <= 0) return [];
  const pool = roster.filter((r) => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 18);
  const out: { ids: string[]; value: number; diff: number }[] = [];
  const push = (ids: string[], value: number) => {
    const diff = (value - gap) / gap;
    if (Math.abs(diff) <= 0.25) out.push({ ids, value: Math.round(value), diff: Math.round(diff * 1000) / 10 });
  };
  pool.forEach((p, i) => {
    push([p.id], p.value);
    for (let j = i + 1; j < pool.length; j += 1) push([p.id, pool[j]!.id], packageValue([p.value, pool[j]!.value]));
  });
  const seen = new Set<string>();
  return out
    .sort((a, b) => a.ids.length - b.ids.length || Math.abs(a.diff) - Math.abs(b.diff))
    .filter((o) => { const k = o.ids[0]!; if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, limit);
}

/* ----------------------------- Rankings gaps ----------------------------- */

export interface GapRow {
  playerId: string;
  name: string;
  position: string;
  team: string;
  yours: number;
  model: number | null;
  sleeper: number | null;
  espn: number | null;
  market: number | null;
  consensus: number | null;
  gap: number | null;
}

/** Average of the outside ranks that exist (not including your own). */
export function consensusRank(ranks: (number | null | undefined)[]): number | null {
  const list = ranks.filter((r): r is number => typeof r === "number" && r > 0);
  if (!list.length) return null;
  return Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10;
}

/** Positive gap = you rank him higher (a smaller number) than consensus. */
export function rankGap(yours: number, consensus: number | null): number | null {
  if (consensus === null) return null;
  return Math.round((consensus - yours) * 10) / 10;
}

/** Spearman rank correlation, −1..1. */
export function spearman(a: number[], b: number[]): number | null {
  const n = Math.min(a.length, b.length);
  if (n < 3) return null;
  const rank = (xs: number[]) => {
    const idx = xs.map((v, i) => [v, i] as const).sort((x, y) => x[0] - y[0]);
    const out = new Array<number>(n);
    idx.forEach(([, i], r) => { out[i] = r + 1; });
    return out;
  };
  const ra = rank(a.slice(0, n));
  const rb = rank(b.slice(0, n));
  const d2 = ra.reduce((s, r, i) => s + (r - rb[i]!) ** 2, 0);
  return Math.round((1 - (6 * d2) / (n * (n * n - 1))) * 100) / 100;
}

export function gapSummary(rows: GapRow[]) {
  const byPos = new Map<string, GapRow[]>();
  for (const r of rows) byPos.set(r.position, [...(byPos.get(r.position) ?? []), r]);
  return [...byPos.entries()].map(([position, list]) => {
    const withGap = list.filter((r) => r.gap !== null);
    const avg = withGap.length ? Math.round((withGap.reduce((s, r) => s + Math.abs(r.gap!), 0) / withGap.length) * 10) / 10 : null;
    const corr = spearman(withGap.map((r) => r.yours), withGap.map((r) => r.consensus!));
    return { position, count: list.length, avgGap: avg, agreement: corr };
  });
}

/** Trade-value share kept by streamable positions (K/DEF are replaceable off waivers every week). */
export function streamerMultiplier(position: string): number {
  if (position === "K") return 0.25;
  if (position === "DEF" || position === "DST") return 0.4;
  return 1;
}

/**
 * Weekly expectation with no zero tail. Projection rows only ever cover the
 * next week or two, so weeks the feed never projected fall back to the
 * player's own healthy rate — otherwise a late-season starter reads as retired.
 */
export function expectationSeries(
  weeks: number[],
  projected: Map<number, number> | undefined,
  healthyRate: number,
): (number | null)[] {
  return weeks.map((w) => {
    const pts = projected?.get(w);
    if (pts !== undefined && pts > 0) return pts;
    return healthyRate > 0 ? healthyRate : null;
  });
}

/** Share of his NFL team's recent touches at his position (0–1); null when unknown. */
export function touchShare(mine: number, teamTotal: number): number | null {
  if (!(teamTotal > 0) || mine < 0) return null;
  return Math.min(1, Math.max(0, mine / teamTotal));
}

/**
 * Role evidence, kept deliberately small: a feature back whose workload share
 * is intact keeps a slight premium (his job did not split away while he was
 * out), while a true goal-line body with almost none of the touches is trimmed.
 */
export function roleFactor(share: number | null): number {
  if (share === null) return 1;
  if (share >= 0.55) return 1.06;
  if (share >= 0.35) return 1.02;
  if (share >= 0.15) return 1;
  return 0.95;
}

/* ------------------------- Context model (admin lab) ------------------------ */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Games of evidence the prior is worth: two bad weeks barely move a proven player; ten do. */
export const PRIOR_GAMES = 6;

/**
 * Talent-aware weekly rate. Blends this season's production with a prior
 * (last season when he played enough, else our projection) weighted like
 * PRIOR_GAMES games, so a slow start gets leeway that fades as the sample
 * grows. Recent form nudges at most ±6%.
 */
export function talentRate(i: {
  proj: number;
  seasonPpg: number | null;
  games: number;
  recentPpg: number | null;
  priorPpg: number | null;
  priorGames: number;
}): { rate: number; talent: number; leeway: number; form: number } {
  const prior = i.priorGames >= 6 && i.priorPpg !== null && i.priorPpg > 0 ? i.priorPpg : i.proj > 0 ? i.proj : i.seasonPpg ?? 0;
  const n = i.seasonPpg === null ? 0 : i.games;
  const talent = n > 0 ? (PRIOR_GAMES * prior + n * i.seasonPpg!) / (PRIOR_GAMES + n) : prior;
  const leeway = PRIOR_GAMES / (PRIOR_GAMES + n);
  const form = i.recentPpg !== null && n >= 4 ? clamp(((i.recentPpg - talent) / Math.max(talent, 4)) * 0.15, -0.06, 0.06) : 0;
  const base = i.proj > 0 ? 0.6 * i.proj + 0.4 * talent : talent;
  return { rate: base * (1 + form), talent, leeway, form };
}

/** Opponent multiplier from points allowed to the position vs league average (±12%). */
export function sosMultiplier(allowed: number | null | undefined, leagueAvg: number): number {
  if (allowed == null || !(leagueAvg > 0)) return 1;
  return clamp(1 + (allowed / leagueAvg - 1) * 0.5, 0.88, 1.12);
}

/** Offense environment: team fantasy output vs league and its recent direction (±6%). */
export function offenseFactor(teamPpg: number | null, leaguePpg: number, recentPpg: number | null): number {
  if (teamPpg === null || !(leaguePpg > 0)) return 1;
  const level = clamp((teamPpg / leaguePpg - 1) * 0.15, -0.04, 0.04);
  const trend = recentPpg === null || !(teamPpg > 0) ? 0 : clamp((recentPpg / teamPpg - 1) * 0.1, -0.02, 0.02);
  return 1 + level + trend;
}

/** Pace: offensive plays per game vs league average (±3%) — more snaps, more chances. */
export function paceFactor(playsPerGame: number | null, leagueAvg: number): number {
  if (playsPerGame === null || !(leagueAvg > 0)) return 1;
  return 1 + clamp((playsPerGame / leagueAvg - 1) * 0.3, -0.03, 0.03);
}

/**
 * High-value role: his share of his team's red-zone targets vs his share of
 * all targets (±4%). A receiver who gets the looks near the end zone scores
 * more than his raw volume says. Needs 4+ team red-zone targets.
 */
export function redZoneFactor(rzTargets: number, teamRzTargets: number, targets: number, teamTargets: number): number {
  if (teamRzTargets < 4 || !(teamTargets > 0) || targets <= 0) return 1;
  const rzShare = rzTargets / teamRzTargets;
  const share = targets / teamTargets;
  return 1 + clamp(((rzShare - share) / Math.max(share, 0.05)) * 0.08, -0.04, 0.04);
}

/** Role direction: recent share of team volume vs his season share (±5%). */
export function roleTrendFactor(seasonShare: number | null, recentShare: number | null): number {
  if (seasonShare === null || recentShare === null) return 1;
  return 1 + clamp(((recentShare - seasonShare) / Math.max(seasonShare, 0.05)) * 0.1, -0.05, 0.05);
}

/** Blocking unit (PFF-style 0–100 grade): small edge either way (±3%). */
export function lineFactor(grade: number | null | undefined): number {
  if (grade == null || !Number.isFinite(grade)) return 1;
  return 1 + clamp(((grade - 65) / 100) * 0.2, -0.03, 0.03);
}

/**
 * Week-by-week outlook. Weeks our projections cover keep that number (it
 * already prices the matchup); later weeks use his context-adjusted rate times
 * the opponent multiplier. Bye weeks score zero.
 */
export function contextSeries(
  weeks: number[],
  projected: Map<number, number> | undefined,
  rate: number,
  context: number,
  sos: (week: number) => number,
  bye: (week: number) => boolean,
): number[] {
  return weeks.map((w) => {
    if (bye(w)) return 0;
    const pts = projected?.get(w);
    if (pts !== undefined && pts > 0) return pts;
    return rate > 0 ? rate * context * sos(w) : 0;
  });
}

export interface LabFactor { key: string; label: string; pct: number; note: string }
export interface LabSlate { week: number; opp: string | null; rank: number | null; playoff: boolean }

/**
 * Market-anchored value: the trade market (real trades) sets the base and our
 * model can only move it within ±room. `scale` cancels any systematic gap
 * between the model's and market's units (median model/market ratio).
 * Without market coverage the model leads, guarded by a consensus rank value.
 */
export function anchoredValue(model: number, market: number | null, guard: number | null, scale = 1, room = 0.25): number {
  if (market !== null && market > 0) {
    const ratio = model / (market * Math.max(0.01, scale));
    const nudge = Math.min(1 + room, Math.max(1 - room, ratio));
    return round1(market * nudge);
  }
  if (guard !== null && guard > 0) {
    const blended = model * 0.6 + guard * 0.4;
    return round1(Math.min(guard * (1 + room * 2), Math.max(guard * (1 - room * 2), blended)));
  }
  return round1(model);
}
