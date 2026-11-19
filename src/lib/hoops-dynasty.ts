/**
 * Dynasty for the daily sports (basketball, hockey, baseball, college football):
 * pure rules shared by Dynasty HQ, the rookie draft and the season rollover.
 * Values live on each sport's dynasty board scale (0–100); a rookie pick is worth
 * the rookie expected at that slot, so picks and players add up on one scale.
 */
import { makeRng, mixSeed } from "./games/rng";
import { lotteryWeights, teamWindow, type Window } from "./dynasty";
import { rookieOrder, type PlayoffGame, type RookieOrderMode } from "./rookie-order";
import type { DailySport } from "./fantasy-sports";

/** Age a player's dynasty value starts to slide, by sport. */
export const DAILY_SELL_AGE: Record<DailySport, number> = { nba: 30, nhl: 31, mlb: 31, ncaaf: 99 };
export const dailyPastPrime = (sport: DailySport) => (_position: string, age: number | null | undefined) => Boolean(age && age >= DAILY_SELL_AGE[sport]);
/** Players this young count toward a roster's youth. */
export const DAILY_YOUNG_AGE: Record<DailySport, number> = { nba: 25, nhl: 25, mlb: 26, ncaaf: 99 };
/** A future pick loses this much a year. */
export const PICK_DISCOUNT = 0.86;

/**
 * What a rookie pick is worth: the board value of the rookie expected at that
 * overall slot (best rookies first), discounted for each year away. Past the
 * end of the class it tails off.
 */
export function dailyPickValue(rookieValues: number[], overall: number, seasonsOut: number) {
  const sorted = [...rookieValues].sort((a, b) => b - a);
  const i = Math.max(0, overall - 1);
  let v: number;
  if (i < sorted.length) v = sorted[i]!;
  else {
    const last = sorted[sorted.length - 1] ?? 4;
    v = last * Math.pow(0.9, i - sorted.length + 1);
  }
  return Math.round(v * Math.pow(PICK_DISCOUNT, Math.max(0, seasonsOut)) * 10) / 10;
}

/** Overall pick number from round and slot (1-based). */
export const overallOf = (round: number, slot: number, teams: number) => (round - 1) * teams + slot;

/**
 * The rookie order, first pick first, under the league's rule. Lottery draws are
 * seeded by league + class so everyone sees the same result on every load.
 * Basketball has no consolation bracket or bench-proof max points, so
 * toilet_bowl and max_pf fall back to points scored (and say so in `note`).
 */
export function dailyRookieOrder(opts: {
  mode: RookieOrderMode;
  standingsBestFirst: string[];
  playoffIds: string[];
  pointsFor: Map<string, number>;
  games?: PlayoffGame[];
  championId?: string | null;
  runnerUpId?: string | null;
  lottery?: { seed: string; topWeight: number } | null;
  manual?: string[] | null;
}): { order: string[]; note: string | null } {
  const ids = opts.standingsBestFirst;
  if (opts.mode === "manual" && opts.manual?.length) {
    const m = opts.manual.filter((id) => ids.includes(id));
    return { order: [...m, ...[...ids].reverse().filter((id) => !m.includes(id))], note: null };
  }
  const totals = new Map(ids.map((id) => {
    const pf = opts.pointsFor.get(id) ?? 0;
    return [id, { pf, maxPf: pf, adjustedPf: pf, shortWeeks: [] as number[] }];
  }));
  const fallback = opts.mode === "max_pf" || opts.mode === "toilet_bowl";
  const mode: RookieOrderMode = fallback ? "points" : opts.mode === "lottery" || opts.mode === "manual" ? "reverse" : opts.mode;
  let order = rookieOrder(mode, { standings: ids, playoffIds: opts.playoffIds, totals, games: opts.games ?? [], championId: opts.championId ?? null, runnerUpId: opts.runnerUpId ?? null });
  if (opts.mode === "lottery" && opts.lottery) {
    const inPlayoffs = new Set(opts.playoffIds);
    const missed = order.filter((id) => !inPlayoffs.has(id));
    const rng = makeRng(mixSeed(0, opts.lottery.seed));
    const pool = lotteryWeights(missed, opts.lottery.topWeight);
    const drawn: string[] = [];
    while (pool.length) {
      const total = pool.reduce((n, p) => n + p.weight, 0);
      let r = rng.next() * total;
      let k = 0;
      for (; k < pool.length - 1; k++) { r -= pool[k]!.weight; if (r <= 0) break; }
      drawn.push(pool.splice(k, 1)[0]!.teamId);
    }
    order = [...drawn, ...order.filter((id) => inPlayoffs.has(id))];
  }
  return {
    order,
    note: fallback ? "This sport has no bench-proof max points or consolation bracket, so the order uses points scored (non-playoff teams first)." : null,
  };
}

/** Where each team's pick lands in a class (1-based slot), from the order. */
export const slotsFrom = (order: string[]) => new Map(order.map((id, i) => [id, i + 1]));

export interface DailyTeamValue { teamId: string; players: Array<{ value: number; age: number | null }>; pickValue: number }

/** Each team's window from its roster strength, youth and pick capital (scaled to the league). */
export function dailyWindows(sport: DailySport, teams: DailyTeamValue[]): Map<string, { window: Window; score: number; playerValue: number; youngPct: number; avgAge: number | null }> {
  const young = DAILY_YOUNG_AGE[sport];
  const rows = teams.map((t) => {
    const playerValue = t.players.reduce((n, p) => n + p.value, 0);
    const youngValue = t.players.filter((p) => p.age !== null && p.age <= young).reduce((n, p) => n + p.value, 0);
    const aged = t.players.filter((p) => p.age !== null && p.value > 0);
    const w = aged.reduce((n, p) => n + p.value, 0);
    return { t, playerValue, youngPct: playerValue > 0 ? youngValue / playerValue : 0, avgAge: w > 0 ? Math.round((aged.reduce((n, p) => n + p.age! * p.value, 0) / w) * 10) / 10 : null };
  });
  const maxP = Math.max(1, ...rows.map((r) => r.playerValue));
  const maxK = Math.max(1, ...rows.map((r) => r.t.pickValue));
  return new Map(rows.map((r) => {
    const read = teamWindow(r.playerValue / maxP, r.youngPct, r.t.pickValue / maxK);
    return [r.t.teamId, { ...read, playerValue: Math.round(r.playerValue * 10) / 10, youngPct: Math.round(r.youngPct * 100), avgAge: r.avgAge }];
  }));
}
