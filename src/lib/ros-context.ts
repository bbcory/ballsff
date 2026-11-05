/**
 * Rest-of-season "context rate": a per-game outlook that reads a season the way
 * a fantasy analyst would instead of averaging every box score equally.
 *
 *  - games a player was knocked out of early don't count against him
 *  - proven high-end players keep their preseason baseline longer
 *  - touchdowns regress toward what the player's usage predicts
 *  - consistent boom weeks earn a small ceiling premium
 *
 * Pure functions only; data loading lives in player-value.server.ts.
 */

export interface ContextGame {
  week: number;
  /** Fantasy points in the league's scoring. */
  points: number;
  /** Targets + carries. */
  opportunities: number;
  rushAttempts: number;
  targets: number;
  /** Rushing + receiving touchdowns (passing TDs are not regressed). */
  touchdowns: number;
}

export interface ContextFactor {
  label: string;
  /** Per-game points this factor moved the rate. */
  points: number;
}

export interface ContextRate {
  rate: number;
  healthyGames: number;
  droppedWeeks: number[];
  /** 20th / 80th percentile of healthy games. */
  floor: number;
  ceiling: number;
  factors: ContextFactor[];
}

/** Per-game rate at which a player counts as an established high-end starter. */
const ELITE_RATE: Record<string, number> = { QB: 22, RB: 18, WR: 18, TE: 13 };
const RUSH_TD_PER_ATT: Record<string, number> = { RB: 0.032, QB: 0.03, WR: 0.04, TE: 0.03 };
const REC_TD_PER_TGT: Record<string, number> = { RB: 0.025, WR: 0.045, TE: 0.05, QB: 0 };

const median = (values: number[]) => {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const percentile = (values: number[], p: number) => {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const i = Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))));
  return s[i]!;
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r1 = (v: number) => Math.round(v * 10) / 10;

/**
 * A game the player clearly didn't finish: usage and points both collapse far
 * below his own norm. Needs three games to know what "normal" is.
 */
export function partialGameWeeks(games: ContextGame[]): number[] {
  if (games.length < 3) return [];
  // "Normal" from his fuller games (75th percentile): with two cut-short games in
  // four, a plain median would treat the injury games as his norm.
  const usual = percentile(games.map((g) => g.opportunities), 0.75);
  const usualPts = percentile(games.map((g) => g.points), 0.75);
  if (usual < 4) return [];
  return games
    .filter((g) => g.opportunities < usual * 0.45 && g.points < usualPts * 0.5)
    .map((g) => g.week);
}

/** How many games of evidence the preseason baseline is worth. */
export function priorStrength(position: string, priorRate: number): number {
  const elite = ELITE_RATE[position] ?? 15;
  return 3 + 4 * clamp(priorRate / elite, 0, 1);
}

/** Fantasy points a touchdown-neutral version of this game would score. */
export function tdRegressedPoints(position: string, game: ContextGame, tdPoints = 6): number {
  if (position === "QB") return game.points;
  const expected =
    game.rushAttempts * (RUSH_TD_PER_ATT[position] ?? 0.03) + game.targets * (REC_TD_PER_TGT[position] ?? 0.04);
  const target = 0.5 * game.touchdowns + 0.5 * expected;
  return Math.max(0, game.points + (target - game.touchdowns) * tdPoints);
}

/** Season-level advanced signals from public play-by-play. All optional. */
export interface AdvancedSignals {
  /** Weighted opportunity rating: 1.5 x target share + 0.7 x air-yards share. */
  wopr?: number | null;
  /** Rushing + receiving EPA per opportunity (targets + carries). */
  epaPerOpportunity?: number | null;
  /** His team's main passer, EPA per pass attempt. */
  qbEpaPerPlay?: number | null;
  /** His team's main passer, completion % over expected. */
  qbCpoe?: number | null;
  /** Share of touches gaining 10+ yards. */
  explosiveRate?: number | null;
  /** Next Gen Stats: average yards of separation at the catch point/throw. */
  separation?: number | null;
  /** Next Gen Stats: yards after catch over expected, per reception. */
  yacOverExpected?: number | null;
  /** Next Gen Stats: rush yards over expected per carry. */
  ryoePerAtt?: number | null;
  /** Sample behind the NGS lines (targets for receivers, carries for backs). */
  ngsVolume?: number | null;
  games?: number;
}

/** Typical values for a fantasy starter, the point advanced signals pivot on. */
const WOPR_PIVOT: Record<string, number> = { WR: 0.45, TE: 0.32, RB: 0.18 };
const EPA_PIVOT: Record<string, number> = { WR: 0.2, TE: 0.15, RB: -0.05 };
const QB_EPA_PIVOT = 0.05;

/**
 * Bounded multiplier from advanced signals. Each signal is shrunk toward
 * neutral by sample size so three games of EPA can't swing a value much.
 */
export function advancedMultiplier(
  position: string,
  adv: AdvancedSignals | undefined,
): { mult: number; factors: { label: string; pct: number }[] } {
  const factors: { label: string; pct: number }[] = [];
  if (!adv || position === "QB") return { mult: 1, factors };
  const trust = (adv.games ?? 0) / ((adv.games ?? 0) + 4);
  let mult = 1;
  const add = (label: string, pct: number) => {
    const p = pct * trust;
    if (Math.abs(p) >= 0.005) factors.push({ label, pct: Math.round(p * 1000) / 10 });
    mult *= 1 + p;
  };
  if (adv.wopr != null && WOPR_PIVOT[position] != null) {
    const pct = clamp(0.3 * (adv.wopr - WOPR_PIVOT[position]!), -0.06, 0.06);
    add(pct >= 0 ? "Commands a big share of looks" : "Thin share of looks", pct);
  }
  if (adv.epaPerOpportunity != null && EPA_PIVOT[position] != null) {
    const pct = clamp(0.12 * (adv.epaPerOpportunity - EPA_PIVOT[position]!), -0.04, 0.04);
    add(pct >= 0 ? "Efficient with his touches (EPA)" : "Inefficient so far (EPA)", pct);
  }
  if ((position === "WR" || position === "TE") && adv.qbEpaPerPlay != null) {
    const cpoe = adv.qbCpoe != null ? clamp(adv.qbCpoe / 100, -0.05, 0.05) : 0;
    const pct = clamp(0.25 * (adv.qbEpaPerPlay - QB_EPA_PIVOT) + 0.3 * cpoe, -0.05, 0.05);
    add(pct >= 0 ? "Quarterback play lifts him" : "Quarterback play holds him back", pct);
  }
  // Next Gen Stats tracking signals, trusted by their own sample size.
  const vol = adv.ngsVolume ?? 0;
  if ((position === "WR" || position === "TE") && vol > 0) {
    const t = vol / (vol + 30);
    const pivot = position === "WR" ? 2.9 : 3.1;
    if (adv.separation != null) {
      const pct = clamp(0.03 * (adv.separation - pivot), -0.03, 0.03) * t;
      add(pct >= 0 ? "Gets open (separation)" : "Struggles to separate", pct / Math.max(trust, 0.01));
    }
    if (adv.yacOverExpected != null) {
      const pct = clamp(0.012 * adv.yacOverExpected, -0.02, 0.02) * t;
      add(pct >= 0 ? "Creates after the catch" : "Little after the catch", pct / Math.max(trust, 0.01));
    }
  }
  if (position === "RB" && vol > 0 && adv.ryoePerAtt != null) {
    const t = vol / (vol + 60);
    const pct = clamp(0.03 * adv.ryoePerAtt, -0.03, 0.03) * t;
    add(pct >= 0 ? "Beats expected rushing yards" : "Below expected rushing yards", pct / Math.max(trust, 0.01));
  }
  return { mult: clamp(mult, 0.86, 1.16), factors };
}

export function contextRate(input: {
  position: string;
  priorRate: number;
  games: ContextGame[];
  throughWeek: number;
  advanced?: AdvancedSignals | undefined;
}): ContextRate {
  const { position, priorRate } = input;
  const factors: ContextFactor[] = [];
  if (!["QB", "RB", "WR", "TE"].includes(position) || input.games.length === 0) {
    return { rate: priorRate, healthyGames: input.games.length, droppedWeeks: [], floor: 0, ceiling: 0, factors };
  }

  const dropped = partialGameWeeks(input.games);
  const healthy = input.games.filter((g) => !dropped.includes(g.week));

  let wSum = 0;
  let rawSum = 0;
  let adjSum = 0;
  for (const g of healthy) {
    const w = Math.pow(0.5, Math.max(0, input.throughWeek - g.week) / 4);
    wSum += w;
    rawSum += g.points * w;
    adjSum += tdRegressedPoints(position, g) * w;
  }
  const rawAll = input.games.reduce((n, g) => n + g.points, 0) / input.games.length;
  const observedRaw = wSum > 0 ? rawSum / wSum : 0;
  const observed = wSum > 0 ? adjSum / wSum : 0;

  const k = priorStrength(position, priorRate);
  const w = healthy.length / (healthy.length + k);
  let rate = priorRate * (1 - w) + observed * w;

  const pts = healthy.map((g) => g.points);
  // Boom potential is reported (ceiling, factor note) but never added to the
  // per-game rate: a ceiling belongs in the range, and adding it biased every
  // volatile player's expected points upward.
  const boom = clamp(0.1 * (percentile(pts, 0.8) - observedRaw), 0, 1.5);

  const adv = advancedMultiplier(position, input.advanced);
  const beforeAdv = rate;
  rate *= adv.mult;
  for (const f of adv.factors) factors.push({ label: f.label, points: r1((beforeAdv * f.pct) / 100) });

  if (dropped.length) factors.push({ label: `Ignored ${dropped.length} cut-short game${dropped.length > 1 ? "s" : ""}`, points: r1((observedRaw - rawAll) * w) });
  if (Math.abs(observed - observedRaw) >= 0.3)
    factors.push({ label: observed > observedRaw ? "Touchdowns due based on usage" : "Touchdown luck priced out", points: r1((observed - observedRaw) * w) });
  factors.push({ label: `Preseason baseline kept at ${Math.round((1 - w) * 100)}%`, points: r1((priorRate - observed) * (1 - w)) });
  if (boom >= 0.2) factors.push({ label: "Boom weeks (in his ceiling, not his average)", points: 0 });

  return { rate: Math.max(0, r1(rate)), healthyGames: healthy.length, droppedWeeks: dropped, floor: r1(percentile(pts, 0.2)), ceiling: r1(percentile(pts, 0.8)), factors };
}

/**
 * Move a weekly projection's LEVEL toward the season-in-context outlook while
 * keeping its matchup / game-script / injury SHAPE. The context rate is a
 * healthy per-game level, so it is compared with the model's healthy base
 * (before matchup and injury), and the resulting ratio scales the finished
 * weekly number. Blending the finished number toward the healthy rate (the old
 * way) quietly undid part of every injury tag and tough-matchup cut.
 * Zero (bye, out) stays zero. Bounds are even both ways (÷1.25 … ×1.25).
 */
export function contextAdjustedWeekly(weeklyPoints: number, contextPerGame: number, healthyGames: number, healthyBase?: number): number {
  if (weeklyPoints <= 0 || contextPerGame <= 0 || healthyGames <= 0) return weeklyPoints;
  const w = 0.45 * (healthyGames / (healthyGames + 2));
  const base = healthyBase != null && healthyBase > 0 ? healthyBase : weeklyPoints;
  const ratio = clamp(1 + w * (contextPerGame / base - 1), 0.8, 1.25);
  return Math.round(weeklyPoints * ratio * 100) / 100;
}
