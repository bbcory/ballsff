/**
 * Shared trade-grading types and the small bits of math the UI needs.
 *
 * The heavy valuation lives in player-value.ts / player-value.server.ts — the
 * exact same engine behind the roster value metric and position rankings — so
 * a trade grade can never contradict your own rankings board. The old
 * standalone formula is kept in trade-value-legacy.ts as a third opinion and
 * as a fallback when projections are missing.
 */

export type Verdict = "Fair" | "Slight edge" | "Clear win" | "Lopsided";

export interface TradePlayerValue {
  id: string;
  name: string;
  position: string;
  nflTeam: string;
  headshot: string | null;
  injury: string;
  /** Rest-of-season projected points in this league's scoring. */
  ros: number;
  /** Replacement level at his position for this league. */
  replacement: number;
  /** League value: points above replacement. */
  vor: number;
  /** Public market value, rescaled onto the same points scale. */
  market: number;
  /** Untouched market value from the public feed. */
  marketRaw: number;
  marketRank: number | null;
  /** The old calculator's number, scaled onto the same points scale. */
  legacy: number;
  boardRank: number;
  /** Role on his current roster: starter, flex or depth. */
  role: "starter" | "flex" | "insurance";
  /** True when our value and the public market disagree sharply. */
  offMarket: boolean;
  /** Share of his value that comes from the fantasy playoff weeks. */
  playoffShare: number;
  /** Where his trade points come from: next week, later weeks, handcuff insurance. */
  breakdown?: { week: number; ros: number; insurance: number };
}

export interface TradeSideTotals {
  teamId: string;
  teamName: string;
  league: number;
  market: number;
  legacy: number;
  blended: number;
  /** Value this team loses to forced drops when it takes back extra players. */
  spotCost?: number;
  players: TradePlayerValue[];
}

export interface LineupImpact {
  teamId: string;
  teamName: string;
  beforePerWeek: number;
  afterPerWeek: number;
  deltaPerWeek: number;
  beforeRos: number;
  afterRos: number;
  groups: { group: string; before: number; after: number; delta: number }[];
  rosterBefore: number;
  rosterAfter: number;
  rosterLimit: number;
  starterGain: number;
  depthLoss: number;
  warning: string;
}

export interface TradeGrade {
  a: TradeSideTotals;
  b: TradeSideTotals;
  gap: number;
  /** Share of all received trade value credited to each team. */
  valueShare: { a: number; b: number };
  verdict: Verdict;
  favors: "a" | "b" | null;
  impact: { a: LineupImpact; b: LineupImpact };
  weeksLeft: number;
  week: number;
  playoffWeeks: number[];
  playoffWeighted: boolean;
  marketWeight: number;
  hasMarket: boolean;
  hasCustomBoard: boolean;
  analysis: { a: string; b: string; summary: string };
  /** Dynasty leagues: the deal on dynasty value, today and two seasons out (picks count toward later). */
  dynasty?: DynastyTradeRead | null;
}

export interface DynastySideRead {
  nowGain: number;
  futureGain: number;
  share: number;
  verdict: "wins-both" | "wins-now" | "builds-later" | "even" | "loses-both";
  label: string;
}
export interface DynastyTradeRead { a: DynastySideRead; b: DynastySideRead; nextClass: number }

/**
 * Team A receives side B's package and vice versa. Keep whole-number shares
 * complementary so the result is easy to scan and always totals 100.
 */
export function tradeValueShare(sentByA: number, sentByB: number) {
  const receivedByA = Math.max(0, sentByB);
  const receivedByB = Math.max(0, sentByA);
  const total = receivedByA + receivedByB;
  if (total <= 0) return { a: 50, b: 50 };
  const a = Math.round((receivedByA / total) * 100);
  return { a, b: 100 - a };
}

export function verdictFor(gap: number): Verdict {
  if (gap <= 0.05) return "Fair";
  if (gap <= 0.1) return "Slight edge";
  if (gap <= 0.18) return "Clear win";
  return "Lopsided";
}

/** Blend league value with the public market. Weight is the market's share. */
export function blendValue(league: number, market: number, marketWeight: number): number {
  const w = Math.min(1, Math.max(0, marketWeight));
  return Math.round((league * (1 - w) + market * w) * 10) / 10;
}

/**
 * Depth credit for bench players below replacement level.
 *
 * Starter value is points above replacement, so anyone at or below replacement
 * used to be worth exactly zero — even a strong bench piece one injury away
 * from starting. Depth credit gives those players a small value that ramps up
 * as they approach starter-worthy: nothing for true roster clutter (under 60%
 * of replacement), up to ~12% of replacement level for a near-starter. A bench
 * player can never out-value a marginal starter.
 */
export function depthCredit(ros: number, replacement: number): number {
  if (replacement <= 0 || ros >= replacement) return 0;
  const floor = replacement * 0.6;
  if (ros <= floor) return 0;
  return Math.round((ros - floor) * 0.3 * 10) / 10;
}
