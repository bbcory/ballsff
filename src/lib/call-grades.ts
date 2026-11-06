/**
 * Grading saved Lab predictions (Breakout / Buy low / Sell high) against what
 * actually happened. Every call is compared with the player's own PPR scoring
 * rate before the call, over the next four games he plays:
 *  - Breakout: hit when he scores 20%+ more per game.
 *  - Buy low: hit when he scores 10%+ more per game.
 *  - Sell high: hit when he scores 10%+ less per game.
 * Two games are needed to grade; a call with fewer than two games after five
 * weeks (injury, benching) is dropped instead of counted.
 */

export type GradedCall = "breakout" | "buy_low" | "sell_high";
export type CallResult = "hit" | "miss" | "pending" | "void";

export const GRADE_WINDOW = 4;
export const MIN_GAMES = 2;
export const VOID_AFTER_WEEKS = 5;

export const CALL_THRESHOLDS: Record<GradedCall, number> = { breakout: 1.2, buy_low: 1.1, sell_high: 0.9 };

export const CALL_RULE: Record<GradedCall, string> = {
  breakout: "Hit = 20%+ more points per game over his next 4 games than before the call.",
  buy_low: "Hit = 10%+ more points per game over his next 4 games than before the call.",
  sell_high: "Hit = 10%+ fewer points per game over his next 4 games than before the call.",
};

/** Average points over the games played from the call week on (bye weeks skipped). */
export function rateSince(weekly: Map<number, number>, callWeek: number, window = GRADE_WINDOW) {
  const weeks = [...weekly.keys()].filter((w) => w >= callWeek).sort((a, b) => a - b).slice(0, window);
  if (!weeks.length) return { rate: null as number | null, games: 0 };
  const total = weeks.reduce((s, w) => s + (weekly.get(w) ?? 0), 0);
  return { rate: Math.round((total / weeks.length) * 10) / 10, games: weeks.length };
}

/** Average points over the games played before the call week. */
export function rateBefore(weekly: Map<number, number>, callWeek: number) {
  const weeks = [...weekly.keys()].filter((w) => w < callWeek);
  if (!weeks.length) return null;
  return Math.round((weeks.reduce((s, w) => s + (weekly.get(w) ?? 0), 0) / weeks.length) * 10) / 10;
}

export function gradeForecastCall(call: GradedCall, rateAtCall: number, since: { rate: number | null; games: number }, weeksElapsed: number): CallResult {
  if (since.rate === null || since.games < MIN_GAMES) return weeksElapsed >= VOID_AFTER_WEEKS ? "void" : "pending";
  if (since.games < GRADE_WINDOW && weeksElapsed < GRADE_WINDOW + 1) return "pending";
  const base = Math.max(rateAtCall, 1);
  const ratio = since.rate / base;
  return call === "sell_high" ? (ratio <= CALL_THRESHOLDS.sell_high ? "hit" : "miss") : ratio >= CALL_THRESHOLDS[call] ? "hit" : "miss";
}

export interface CallRecord { call: GradedCall; result: CallResult }

export interface CallSummary { call: GradedCall; hits: number; graded: number; pending: number; hitRate: number | null }

export function summarizeCalls(records: CallRecord[]): Record<GradedCall, CallSummary> {
  const out = {} as Record<GradedCall, CallSummary>;
  for (const call of ["breakout", "buy_low", "sell_high"] as const) {
    const mine = records.filter((r) => r.call === call);
    const hits = mine.filter((r) => r.result === "hit").length;
    const graded = mine.filter((r) => r.result === "hit" || r.result === "miss").length;
    const pending = mine.filter((r) => r.result === "pending").length;
    out[call] = { call, hits, graded, pending, hitRate: graded ? Math.round((hits / graded) * 100) : null };
  }
  return out;
}
