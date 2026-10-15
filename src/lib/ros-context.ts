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
  const usual = median(games.map((g) => g.opportunities));
  const usualPts = median(games.map((g) => g.points));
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

export function contextRate(input: {
  position: string;
  priorRate: number;
  games: ContextGame[];
  throughWeek: number;
}): ContextRate {
  const { position, priorRate } = input;
  const factors: ContextFactor[] = [];
  if (!["QB", "RB", "WR", "TE"].includes(position) || input.games.length === 0) {
    return { rate: priorRate, healthyGames: input.games.length, droppedWeeks: [], factors };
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
  const boom = clamp(0.1 * (percentile(pts, 0.8) - observedRaw), 0, 1.5);
  rate += boom;

  if (dropped.length) factors.push({ label: `Ignored ${dropped.length} cut-short game${dropped.length > 1 ? "s" : ""}`, points: r1((observedRaw - rawAll) * w) });
  if (Math.abs(observed - observedRaw) >= 0.3)
    factors.push({ label: observed > observedRaw ? "Touchdowns due based on usage" : "Touchdown luck priced out", points: r1((observed - observedRaw) * w) });
  factors.push({ label: `Preseason baseline kept at ${Math.round((1 - w) * 100)}%`, points: r1((priorRate - observed) * (1 - w)) });
  if (boom >= 0.2) factors.push({ label: "Ceiling premium", points: r1(boom) });

  return { rate: Math.max(0, r1(rate * 10) / 10), healthyGames: healthy.length, droppedWeeks: dropped, factors };
}
