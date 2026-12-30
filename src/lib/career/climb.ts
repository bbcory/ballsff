/**
 * Career, new careers of the arcade look — his overall goes up with how he plays (Cory, Dec 27, 2026: BB Players/CAREER-LEAGUE.md 6.4 to 6.7).
 *  - In school nearly directly: each game is worth so much of his overall by what his thumb did in it (form.ts `handOf`), from nothing for a poor one, and it never goes down.
 *    The one season the story needs takes a good thumb from the high fifties to about 80. Every year he stays on teaches less.
 *  - In the league slower, and slower again as he gets older or near what is open to him.
 *  - The boards read the same overall (`placeOf`): so the same play makes the rookie and his pick, and nothing is set on draft night.
 * Which ratings: those he used, and those with the most left in them. His ceilings, the training points and the body's years stay as they are. Old careers have none of this. Pure.
 */
import type { CareerPlayer, CareerSport, EngineKit, GameResult, Stage } from "./contract";
import { formOf, handOf, openTo, SKIP_FORM } from "./form";
import { growFrom, type Gain } from "./math";
import { overallFor } from "./open";

/** What the best game there is brings, in points of overall. (Basketball plays about three times as many.) */
export const BEST: Record<CareerSport, Record<Stage, number>> = {
  nfl: { hs: 1.8, college: 1.8, predraft: 1, pro: 0.16, retired: 0 },
  nba: { hs: 1.2, college: 0.7, predraft: 0.5, pro: 0.024, retired: 0 },
};
/** Under this a game brings nothing; from there it is worth more and more. */
const POOR = 0.2;
const BEND = 0.7;
/** Each school year after his first is worth this much of the one before. */
const AGAIN = 0.4;
/** School alone makes nobody better than this, and it gets slow a few points before. */
const SCHOOL = { top: 84, slow: 6 };
/** Whoever starts lower learns faster: the way to `to` is the same number of games from anywhere, as from `from`. */
const WAY = { from: 58, to: 80 };
/** In the league the last points to what is open to him come slowly. */
const NEAR = 7;

export const worthOf = (hand: number) => (hand <= POOR ? 0 : Math.pow((Math.min(1, hand) - POOR) / (1 - POOR), BEND));

/** What this game adds to his overall. `year`: school years behind him. */
export function climbOf(sport: CareerSport, stage: Stage, hand: number, o: { ovr: number; open: number; year: number; age: number; start: number }): number {
  const by = BEST[sport][stage] * worthOf(hand);
  if (stage === "pro") return by * o.age * Math.max(0, Math.min(1, (o.open - o.ovr) / NEAR));
  return ((by * (WAY.to - o.start)) / (WAY.to - WAY.from)) * Math.pow(AGAIN, o.year) * Math.max(0, Math.min(1, (SCHOOL.top - o.ovr) / SCHOOL.slow));
}

/** A game, for a career that climbs: `growFrom` for the rest of him (wear, form), and his overall by how he played. */
export function climbFrom(p: CareerPlayer, r: GameResult, kit: EngineKit, stage: Stage, season: number, share = 1): { player: CareerPlayer; gains: Gain[] } {
  const t = kit.tables[p.pos], was = growFrom(p, { ...r, growth: [] }, kit, {}, true, stage).player;
  if (!t || !was.climb) return { player: was, gains: [] };
  const y = was.climb.y ?? (stage === "hs" ? undefined : season), open = openTo(was, kit), rate = (x: CareerPlayer["now"]) => overallFor(t, was, x);
  const at = rate(was.now), top = rate(open), start = was.climb.o ?? at;
  // (A game he skipped, or hardly played: a little under an ordinary one, and never more than he shows himself.)
  const hand = handOf(was, r, kit.growth.hand) ?? Math.min(SKIP_FORM, formOf(was));
  const to = at + was.climb.f + share * climbOf(was.sport, stage, hand, { ovr: at, open: top, year: y === undefined ? 0 : Math.max(0, season - y), age: kit.growth.age(was.pos, was.age).gain, start });
  const now = { ...was.now }, used: Record<string, number> = {};
  for (const e of r.growth) for (const [k, share] of Object.entries(kit.growth.groups[e.group] ?? {})) used[k] = (used[k] ?? 0) + Math.max(0, e.amount) * share;
  const most = Math.max(0.001, ...Object.values(used)), goal = Math.min(Math.floor(to), top);
  let ovr = at;
  for (let n = 0; ovr < goal && n < 200; n++) {
    let best = "", least = 0;
    for (const k of Object.keys(now)) {
      const room = (open[k] ?? 0) - now[k]!, v = room * (0.6 + (used[k] ?? 0) / most);
      if (room > 0 && v > least) (best = k), (least = v);
    }
    if (!best) break;
    now[best]!++;
    ovr = rate(now);
  }
  const gains = Object.keys(now).filter((k) => now[k] !== was.now[k]).map((k) => ({ k, from: was.now[k]!, to: now[k]! }));
  // (What is over goes with him to the next game; at the end of what is open to him there is nothing to save up for.)
  const f = ovr >= top ? 0 : Math.max(0, Math.min(0.999, to - ovr));
  return { player: { ...was, now, climb: { f: Math.round(f * 1000) / 1000, o: start, ...(y === undefined ? {} : { y }) } }, gains };
}

/** Where the boards have somebody of this overall (with what he has saved up toward the next point): Cory's table. Past the last pick: not picked. */
const PLACE: Record<CareerSport, readonly (readonly [ovr: number, pick: number])[]> = {
  nba: [[83, 1], [80.5, 1.6], [79, 3.5], [76.9, 10.5], [73.9, 30.5], [70.9, 60.5], [68, 75]],
  nfl: [[83, 1], [80.5, 1.6], [79, 3.5], [76.9, 10.5], [73.9, 32.5], [70.9, 100.5], [67.9, 256], [65, 330]],
};
export function placeOf(sport: CareerSport, ovr: number): number {
  const t = PLACE[sport];
  if (ovr >= t[0]![0]) return t[0]![1];
  for (let i = 1; i < t.length; i++) {
    const [o1, n1] = t[i]!, [o0, n0] = t[i - 1]!;
    if (ovr >= o1) return n0 + ((o0 - ovr) / (o0 - o1)) * (n1 - n0);
  }
  return t.at(-1)![1] + (t.at(-1)![0] - ovr) * 10;
}
/**
 * The place on the board that ends in that pick: the one team that likes him best decides, so everybody goes earlier than the board has him. (Found by counting drafts:
 * scripts/career-review/climb.ts.)
 */
export function boardPlace(sport: CareerSport, ovr: number): number {
  const n = placeOf(sport, ovr), more = sport === "nfl" ? 17 : 6, most = 30, end = sport === "nfl" ? 100 : 60;
  return n <= 3 ? n : n + more * (n <= most ? (n - 3) / (most - 3) : Math.max(0, (end - n) / (end - most)));
}
/** The worth, on a class's own scale, that has so many of them before him. `values`: everybody else's, in any order. */
export function worthAt(values: readonly number[], place: number): number {
  const v = [...values].sort((a, b) => b - a), n = v.length;
  if (!n) return 0;
  const i = place - 1.5;
  if (i <= 0) return v[0]! - i * 1.2;
  if (i >= n - 1) return v[n - 1]! - (i - n + 1) * 0.1 - 0.05;
  const k = Math.floor(i);
  return v[k]! + (v[k + 1]! - v[k]!) * (i - k);
}
