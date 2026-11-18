/**
 * Dynasty outlook math (client-safe, tested in tests/dynasty-outlook.test.ts).
 * Values are on the dynasty value scale (0–10,000, the same as picks).
 *
 *  - projectValue: a player's value carried 1–2 seasons ahead on his position's age curve.
 *  - bestLineup:   the starting lineup by value under the league's slots.
 *  - teamOutlook:  Now vs Future scores, age profile and 2027/2028 value for one roster.
 *  - windowReason: one plain sentence on why a team is buying or selling.
 *  - dynastyTradeView: a dynasty grade for a trade (now vs future for each side).
 */
import { ageCurve } from "./dynasty-rank";
import { nflSlotAccepts, nflSlotBreadth } from "./nfl-slots";

export interface OutlookPlayer {
  id: string;
  name: string;
  position: string;
  age: number | null;
  /** Dynasty value today (superflex value in superflex leagues). */
  value: number;
}

export interface OutlookPick { season: number; round: number; value: number }

const NON_STARTER = new Set(["BN", "IR", "TAXI", "IL"]);
const r0 = (n: number) => Math.round(n);

/** Value `years` seasons from now on the position's age curve (rookies and prime players hold; vets fall). */
export function projectValue(value: number, position: string, age: number | null, years: number): number {
  if (!value || years <= 0) return value;
  const key = ["QB", "RB", "WR", "TE"].includes(position) ? position : "WR";
  const a = age && age > 15 ? age : 25;
  const now = Math.max(0.05, ageCurve(key, a));
  const then = ageCurve(key, a + years);
  // Young players' values already price in growth, so only half of the upward slope counts.
  const ratio = then >= now ? 1 + (then / now - 1) * 0.5 : then / now;
  return r0(value * ratio);
}

/** Best starting lineup by value under the league's slots (pickiest slots first). */
export function bestLineup<T extends { id: string; position: string; value: number }>(players: T[], slots: { slot: string; count: number }[]): T[] {
  const open = slots.filter((s) => !NON_STARTER.has(s.slot)).flatMap((s) => Array.from({ length: s.count }, () => s.slot)).sort((a, b) => nflSlotBreadth(a) - nflSlotBreadth(b));
  const pool = [...players].sort((a, b) => b.value - a.value);
  const used = new Set<string>();
  const out: T[] = [];
  for (const slot of open) {
    const p = pool.find((x) => !used.has(x.id) && nflSlotAccepts(slot, x.position));
    if (p) { used.add(p.id); out.push(p); }
  }
  return out;
}

export interface TeamOutlook {
  /** Value of today's best lineup. */
  nowValue: number;
  /** Lineup + depth value projected one and two seasons ahead (picks included). */
  value2027: number;
  value2028: number;
  /** The Future score: depth-weighted value over the next three seasons plus picks. */
  futureScore: number;
  avgStarterAge: number | null;
  /** Share of player value by age group. */
  ageGroups: { label: string; value: number; pct: number }[];
  youngest: OutlookPlayer[];
  /** Valuable players at or past the age their position falls off. */
  aging: OutlookPlayer[];
  pickValue: number;
}

const SELL_AGE: Record<string, number> = { QB: 32, RB: 26, WR: 28, TE: 29 };
const DEPTH = 6; // bench players that count toward the future

export function teamOutlook(players: OutlookPlayer[], picks: OutlookPick[], slots: { slot: string; count: number }[], nextClass: number): TeamOutlook {
  const lineup = bestLineup(players, slots);
  const starterIds = new Set(lineup.map((p) => p.id));
  const depth = players.filter((p) => !starterIds.has(p.id)).sort((a, b) => b.value - a.value).slice(0, DEPTH);
  const core = [...lineup, ...depth];
  const weight = (p: OutlookPlayer) => (starterIds.has(p.id) ? 1 : 0.35);
  const sumAt = (years: number) => core.reduce((n, p) => n + projectValue(p.value, p.position, p.age, years) * weight(p), 0);
  // Picks for a class turn into players: they count from that class on.
  const pickAt = (season: number) => picks.filter((pk) => pk.season <= season).reduce((n, pk) => n + pk.value * 0.8, 0);
  const y0 = sumAt(0), y1 = sumAt(1), y2 = sumAt(2);
  const pickValue = picks.reduce((n, pk) => n + pk.value, 0);
  const futureScore = r0(0.25 * y0 + 0.4 * (y1 + pickAt(nextClass)) + 0.35 * (y2 + pickAt(nextClass + 1)));

  const aged = lineup.filter((p) => p.age);
  const avgStarterAge = aged.length ? Math.round((aged.reduce((n, p) => n + (p.age ?? 0), 0) / aged.length) * 10) / 10 : null;
  const groups = [
    { label: "24 and under", test: (a: number) => a <= 24 },
    { label: "25–27", test: (a: number) => a >= 25 && a <= 27 },
    { label: "28–30", test: (a: number) => a >= 28 && a <= 30 },
    { label: "31+", test: (a: number) => a >= 31 },
  ];
  const total = players.reduce((n, p) => n + p.value, 0) || 1;
  const ageGroups = groups.map((g) => {
    const value = players.filter((p) => g.test(p.age ?? 26)).reduce((n, p) => n + p.value, 0);
    return { label: g.label, value: r0(value), pct: Math.round((value / total) * 100) };
  });
  const youngest = players.filter((p) => (p.age ?? 99) <= 24 && p.value >= 1500).sort((a, b) => b.value - a.value).slice(0, 3);
  const aging = players.filter((p) => p.age != null && p.age >= (SELL_AGE[p.position] ?? 30) && p.value >= 1500).sort((a, b) => b.value - a.value).slice(0, 3);
  return {
    nowValue: r0(lineup.reduce((n, p) => n + p.value, 0)),
    value2027: r0(y1 + pickAt(nextClass)),
    value2028: r0(y2 + pickAt(nextClass + 1)),
    futureScore,
    avgStarterAge,
    ageGroups,
    youngest,
    aging,
    pickValue: r0(pickValue),
  };
}

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** One sentence: why this team sits in its window. */
export function windowReason(o: { window: string; nowRank: number; futureRank: number; teams: number; firsts: number; avgStarterAge: number | null; youngPct: number }): string {
  const bits: string[] = [];
  bits.push(`${ord(o.nowRank)} now, ${ord(o.futureRank)} in two years`);
  if (o.avgStarterAge != null) bits.push(`starters average ${o.avgStarterAge.toFixed(1)}`);
  if (o.firsts >= 2) bits.push(`${o.firsts} first-round picks`);
  else if (o.firsts === 0) bits.push("no first-round picks");
  const lead =
    o.window === "contend" ? "Built to win now"
      : o.window === "rebuild" ? "Building for later"
        : o.window === "retool" ? "Aging core, time to retool"
          : "In the mix";
  return `${lead}: ${bits.join(", ")}.`;
}

export interface TradeAssetIn { id: string; name: string; position: string; age: number | null; value: number; pick?: { season: number } }

export interface DynastySideView {
  /** What this side gets minus what it gives: today's value and two seasons out. */
  nowGain: number;
  futureGain: number;
  /** 0–100: this side's share of the deal's dynasty value (50 = even). */
  share: number;
  verdict: "wins-both" | "wins-now" | "builds-later" | "even" | "loses-both";
  label: string;
}

/** A dynasty read of a trade: each side's gain now and two seasons out (picks count toward later). */
export function dynastyTradeView(aGives: TradeAssetIn[], bGives: TradeAssetIn[], nextClass: number): { a: DynastySideView; b: DynastySideView } {
  const now = (x: TradeAssetIn) => (x.pick ? (x.pick.season <= nextClass ? x.value * 0.35 : 0) : x.value);
  const later = (x: TradeAssetIn) => (x.pick ? x.value : projectValue(x.value, x.position, x.age, 2));
  const sum = (list: TradeAssetIn[], f: (x: TradeAssetIn) => number) => list.reduce((n, x) => n + f(x), 0);
  const aNow = sum(bGives, now) - sum(aGives, now);
  const aLater = sum(bGives, later) - sum(aGives, later);
  const totalA = sum(bGives, (x) => (now(x) + later(x)) / 2), totalB = sum(aGives, (x) => (now(x) + later(x)) / 2);
  const shareA = totalA + totalB > 0 ? Math.round((totalA / (totalA + totalB)) * 100) : 50;
  const scale = Math.max(800, (sum(aGives, (x) => x.value) + sum(bGives, (x) => x.value)) * 0.08);
  const read = (nowG: number, laterG: number, share: number): DynastySideView => {
    const n = Math.abs(nowG) < scale ? 0 : Math.sign(nowG), l = Math.abs(laterG) < scale ? 0 : Math.sign(laterG);
    const verdict: DynastySideView["verdict"] =
      n > 0 && l > 0 ? "wins-both" : n < 0 && l < 0 ? "loses-both" : n > 0 && l <= 0 ? "wins-now" : l > 0 && n <= 0 ? "builds-later" : n === 0 && l === 0 ? "even" : n > 0 ? "wins-now" : "builds-later";
    const label = { "wins-both": "Wins now and later", "wins-now": "Wins now, pays later", "builds-later": "Builds for later", even: "Even both ways", "loses-both": "Loses now and later" }[verdict];
    return { nowGain: r0(nowG), futureGain: r0(laterG), share, verdict, label };
  };
  return { a: read(aNow, aLater, shareA), b: read(-aNow, -aLater, 100 - shareA) };
}
