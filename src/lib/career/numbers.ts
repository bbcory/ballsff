/**
 * Career · what a made-up man wears: a number a real one at his spot would. Both sports, every level. Pure, and seeded by the man himself, never drawn from
 * a world's own row of dice, so nothing else about a season moves. Real players, the user and whoever a caller keeps are never touched.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { CareerSport, Level } from "./contract";

/** Numbers that go together, and how often he wears one of them. */
type Share = readonly [nums: readonly number[], often: number];
const to = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

const BACK: Share[] = [[to(20, 39), 60], [to(1, 9), 40]];
const KICK: Share[] = [[to(1, 19), 100]];
const FOOTBALL: Record<string, Share[]> = {
  QB: [[to(1, 12), 78], [to(13, 19), 22]],
  RB: [[to(20, 35), 58], [to(1, 9), 34], [to(40, 49), 8]],
  WR: [[to(1, 9), 28], [to(10, 19), 40], [to(80, 89), 32]],
  TE: [[to(80, 89), 72], [to(40, 49), 14], [to(1, 9), 14]],
  OT: [[to(70, 79), 65], [to(60, 69), 28], [to(50, 59), 7]],
  IOL: [[to(60, 69), 50], [to(70, 79), 28], [to(50, 59), 22]],
  EDGE: [[to(90, 99), 62], [to(50, 59), 28], [to(1, 9), 10]],
  IDL: [[to(90, 99), 80], [to(70, 79), 20]],
  LB: [[to(40, 59), 84], [to(1, 9), 16]],
  CB: BACK, S: BACK, K: KICK, P: KICK,
};
// (43 is left out: it belongs to somebody in the story, tale/faces.ts.)
const FORTIES = [40, 41, 42, 44, 45];
const GUARD: Share[] = [[to(0, 5), 38], [to(10, 15), 28], [to(20, 25), 21], [to(30, 35), 13]];
const WING: Share[] = [[to(0, 5), 28], [to(10, 15), 25], [to(20, 25), 24], [to(30, 35), 19], [FORTIES, 4]];
const BIG: Share[] = [[to(0, 5), 19], [to(10, 15), 18], [to(20, 25), 21], [to(30, 35), 24], [FORTIES, 12], [to(50, 55), 6]];
const HOOPS: Record<string, Share[]> = { PG: GUARD, SG: GUARD, SF: WING, PF: BIG, C: BIG };
/** School rules keep every digit at five or under. The pros have these too. */
const PRO_ONLY: Share = [[7, 8, 9], 7];

const sharesOf = (sport: CareerSport, pos: string, level: Level): Share[] => {
  if (sport === "nfl") return FOOTBALL[pos] ?? [[to(1, 49), 100]];
  const own = HOOPS[pos] ?? WING;
  return level === "pro" ? [...own, PRO_ONLY] : own;
};
/** Would a man at this spot wear it? (No number at all: no.) */
export const fits = (sport: CareerSport, pos: string, level: Level, num: string): boolean =>
  /^\d{1,2}$/.test(num) && String(Number(num)) === num && sharesOf(sport, pos, level).some(([nums]) => nums.includes(Number(num)));

function free(sport: CareerSport, pos: string, level: Level, taken: ReadonlySet<string>, seed: number): string | undefined {
  const open = sharesOf(sport, pos, level).map(([nums, often]) => [nums.filter((x) => !taken.has(String(x))), often] as const).filter(([nums]) => nums.length);
  if (!open.length) return undefined;
  const r = makeRng(seed);
  let at = r.next() * open.reduce((n, [, often]) => n + often, 0);
  const got = open.find(([, often]) => (at -= often) < 0) ?? open[0]!;
  return String(r.pick(got[0]));
}
/** One man's number. Every one that fits is worn: then he shares one. */
export const wearNumber = (sport: CareerSport, pos: string, level: Level, taken: ReadonlySet<string>, seed: number): string =>
  free(sport, pos, level, taken, seed) ?? free(sport, pos, level, new Set(), seed)!;

const OFFENSE = new Set(["QB", "RB", "WR", "TE", "OT", "IOL"]), KICKERS = new Set(["K", "P"]);
const sideOf = (sport: CareerSport, pos: string) => (sport === "nba" ? "" : OFFENSE.has(pos) ? "o" : KICKERS.has(pos) ? "k" : "d");

export interface Man { id: string; p: string; j: string; /** What he wore before he was given `j` (basketball only: `oldNum`). */ j0?: string }
/**
 * The number he'd have if nobody had looked at it. Basketball's made-up men roll again while a number is taken (nba/world/people.ts), so what the others
 * wear moves every die after it: those rolls go on asking for this one, and names, ratings and results stay what they were.
 */
export const oldNum = (m: { j: string }): string => (m as Man).j0 ?? m.j;
export interface DressRule {
  sport: CareerSport;
  level: Level;
  seed: number;
  /** Made up, so his number may change. Everybody else keeps the one he has. */
  made: (id: string) => boolean;
  /** The user's number, when he isn't on the list himself. */
  mine?: string;
  /** Everybody made up gets a new one, whatever he has. */
  fresh?: boolean;
  /** What he'd rather wear when he needs one (a person the story knows). */
  likes?: (id: string) => string | undefined;
}
/**
 * One team: who changes, and into what. A made-up man changes when his number doesn't fit his spot, when it is the user's, or when somebody before him has it
 * on the same side of the ball. A new one is nobody's on the whole team, if that can be. A team that has been through this once gives no change.
 */
export function newNumbers(men: readonly Man[], o: DressRule): Map<string, string> {
  const out = new Map<string, string>(), mine = o.mine ?? men.find((m) => m.id.startsWith("me-"))?.j, his = mine ? [mine] : [];
  const worn = new Set(his), sides: Record<string, Set<string>> = {};
  const near = (m: Man) => (sides[sideOf(o.sport, m.p)] ??= new Set(his));
  const take = (m: Man, j: string) => (worn.add(j), near(m).add(j));
  for (const m of men) if (!o.made(m.id) && m.j) take(m, m.j);
  const need: Man[] = [];
  for (const m of men) {
    if (!o.made(m.id)) continue;
    if (!o.fresh && !near(m).has(m.j) && fits(o.sport, m.p, o.level, m.j)) take(m, m.j);
    else need.push(m);
  }
  for (const m of need) {
    const seed = mixSeed(o.seed, `num:${m.id}`), like = o.likes?.(m.id);
    // (A full team in football can run out: then nobody on his side of the ball has it, and past that he keeps the one he shares.)
    const j = (like && !worn.has(like) && fits(o.sport, m.p, o.level, like) ? like : undefined) ?? free(o.sport, m.p, o.level, worn, seed)
      ?? free(o.sport, m.p, o.level, near(m), seed) ?? (!o.fresh && fits(o.sport, m.p, o.level, m.j) ? m.j : wearNumber(o.sport, m.p, o.level, new Set(), seed));
    take(m, j);
    if (j !== m.j) out.set(m.id, j);
  }
  return out;
}
/** The same, put on the men themselves (a world of the caller's own). */
export function dress(men: Man[], o: DressRule): void {
  const by = newNumbers(men, o);
  if (by.size) for (const m of men) {
    const j = o.made(m.id) ? by.get(m.id) : undefined;
    if (j === undefined) continue;
    if (o.sport === "nba") m.j0 ??= m.j;
    m.j = j;
  }
}
/** The same on a copy: a game's roster, whose men can be the league's own. */
export function dressed<T extends Man>(men: T[], o: DressRule): T[] {
  const by = newNumbers(men, o);
  return by.size ? men.map((m) => (by.has(m.id) && o.made(m.id) ? { ...m, j: by.get(m.id)! } : m)) : men;
}
