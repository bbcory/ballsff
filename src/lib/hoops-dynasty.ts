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
    return [id, { pf, maxPf: pf, adjustedPf: pf, shortWeeks: [] as number[], flags: [] }];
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

/* ---------------- Outlook (rankings tab, weekly report) ---------------- */

/** Peak years by sport: value grows before, holds through, and slides after. */
const AGE_CURVE: Record<DailySport, { rise: number; peakEnd: number; slide: number; steep: number }> = {
  nba: { rise: 24, peakEnd: 29, slide: 0.09, steep: 33 },
  nhl: { rise: 24, peakEnd: 30, slide: 0.08, steep: 34 },
  mlb: { rise: 25, peakEnd: 31, slide: 0.08, steep: 35 },
  ncaaf: { rise: 20, peakEnd: 22, slide: 0.3, steep: 23 },
};

/** A player's board value `years` seasons from now along the sport's age curve. */
export function dailyProjectValue(value: number, sport: DailySport, age: number | null, years: number) {
  if (!years || age == null) return value;
  const c = AGE_CURVE[sport];
  let v = value;
  for (let y = 1; y <= years; y++) {
    const a = age + y;
    if (a <= c.rise) v *= 1.07;
    else if (a <= c.peakEnd) v *= 1;
    else v *= 1 - (a >= c.steep ? c.slide * 1.8 : c.slide);
  }
  return Math.round(v * 10) / 10;
}

export interface DailyOutlookPlayer { id: string; name: string; position: string; age: number | null; value: number }

/** Same fields as football's TeamOutlook, on the board's 0–100 scale. */
export function dailyTeamOutlook(players: DailyOutlookPlayer[], picks: { season: number; value: number }[], sport: DailySport, starters: number, nextClass: number) {
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const sorted = [...players].sort((a, b) => b.value - a.value);
  const lineup = sorted.slice(0, Math.max(1, starters));
  const depth = sorted.slice(lineup.length, lineup.length + 6);
  const starterIds = new Set(lineup.map((p) => p.id));
  const core = [...lineup, ...depth];
  const weight = (p: DailyOutlookPlayer) => (starterIds.has(p.id) ? 1 : 0.35);
  const sumAt = (years: number) => core.reduce((n, p) => n + dailyProjectValue(p.value, sport, p.age, years) * weight(p), 0);
  const pickAt = (season: number) => picks.filter((pk) => pk.season <= season).reduce((n, pk) => n + pk.value * 0.8, 0);
  const y0 = sumAt(0), y1 = sumAt(1), y2 = sumAt(2);
  const aged = lineup.filter((p) => p.age);
  const total = players.reduce((n, p) => n + p.value, 0) || 1;
  const groups = [
    { label: "24 and under", test: (a: number) => a <= 24 },
    { label: "25–27", test: (a: number) => a >= 25 && a <= 27 },
    { label: "28–30", test: (a: number) => a >= 28 && a <= 30 },
    { label: "31+", test: (a: number) => a >= 31 },
  ];
  const sell = DAILY_SELL_AGE[sport];
  return {
    nowValue: r1(lineup.reduce((n, p) => n + p.value, 0)),
    value2027: r1(y1 + pickAt(nextClass)),
    value2028: r1(y2 + pickAt(nextClass + 1)),
    futureScore: r1(0.25 * y0 + 0.4 * (y1 + pickAt(nextClass)) + 0.35 * (y2 + pickAt(nextClass + 1))),
    avgStarterAge: aged.length ? Math.round((aged.reduce((n, p) => n + (p.age ?? 0), 0) / aged.length) * 10) / 10 : null,
    ageGroups: groups.map((g) => {
      const value = players.filter((p) => g.test(p.age ?? 26)).reduce((n, p) => n + p.value, 0);
      return { label: g.label, value: r1(value), pct: Math.round((value / total) * 100) };
    }),
    youngest: players.filter((p) => (p.age ?? 99) <= 24 && p.value >= 20).sort((a, b) => b.value - a.value).slice(0, 3),
    aging: players.filter((p) => p.age != null && p.age >= sell && p.value >= 20).sort((a, b) => b.value - a.value).slice(0, 3),
    pickValue: r1(picks.reduce((n, pk) => n + pk.value, 0)),
    trend: y0 ? y2 / y0 - 1 : 0,
  };
}
