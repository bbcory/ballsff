/**
 * Career · Football · how playing turns into ratings. The shared core applies this table: a game hands back growth
 * events ("rec", 1.4), each event's amount is split over that group's attributes by these shares, then scaled by age.
 * The numbers are checked by scripts/careers.ts against the targets in docs/career/PLAN.md.
 */
import type { CareerPos, GrowthEvent, GrowthTable } from "../../contract";

/** Growth group → attribute → share (each row adds up to 1). The game screen grades plays into these groups. */
export const GROWTH_GROUPS: GrowthTable["groups"] = {
  /** Running, cutting, hitting: anything done at full speed. */
  phy: { spd: 0.25, acc: 0.3, agi: 0.25, str: 0.2 },
  /** Right read, right place, no mental mistakes. */
  men: { awr: 0.6, vis: 0.15, tup: 0.1, pur: 0.15 },
  /** Throws on target. */
  pass: { ths: 0.3, thm: 0.3, thd: 0.22, tup: 0.18 },
  /** Deep balls and throws on the move. */
  arm: { thp: 0.45, thd: 0.2, tor: 0.35 },
  /** Carrying the ball. */
  run: { vis: 0.28, elu: 0.27, pow: 0.25, bsc: 0.2 },
  /** Getting open and catching it. */
  rec: { rte: 0.27, rel: 0.13, cth: 0.27, cit: 0.15, yac: 0.18 },
  /** Blocks held. */
  blk: { pbk: 0.5, rbk: 0.5 },
  /** Beating a blocker to the quarterback. */
  rush: { prp: 0.36, prf: 0.4, bli: 0.24 },
  /** Shedding, tackling, chasing. */
  rund: { rsh: 0.34, tak: 0.4, pur: 0.26 },
  /** Staying with a man or owning a zone. */
  cov: { man: 0.38, zon: 0.38, prs: 0.24 },
  /** Hands on the ball. */
  ball: { bsk: 0.75, zon: 0.25 },
};

export const PHYSICAL = ["spd", "acc", "agi", "str"];

/**
 * When the body starts to go and how fast, by position: backs first, quarterbacks and tight ends last. `rate` is the
 * points a year at the start; it climbs half a point every two years. Every position ends 6 to 12 down at 34.
 */
const FADE: Partial<Record<CareerPos, { from: number; rate: number }>> = {
  RB: { from: 28, rate: 1 },
  WR: { from: 31, rate: 1.5 },
  CB: { from: 31, rate: 1.5 },
  EDGE: { from: 31, rate: 1.5 },
  LB: { from: 31, rate: 1.5 },
  S: { from: 31, rate: 1.5 },
  TE: { from: 32, rate: 2 },
  QB: { from: 32, rate: 2 },
};
const FADE_ELSE = { from: 31, rate: 1.5 };

export const growth: GrowthTable = {
  groups: GROWTH_GROUPS,
  physical: PHYSICAL,
  age(pos, age) {
    // Fast through 23, slower to 27, steady to 30, then a trickle: skill and reads never stop, they just slow down.
    const gain = age <= 23 ? 1 : age <= 27 ? 1 - (age - 23) * 0.1 : age <= 30 ? 0.6 - (age - 27) * 0.05 : Math.max(0.2, 0.45 - (age - 30) * 0.05);
    const f = FADE[pos] ?? FADE_ELSE;
    const years = age - f.from;
    const fade = years < 0 ? 0 : Math.min(3, f.rate + 0.5 * Math.floor(years / 2));
    return { gain, fade };
  },
};

/**
 * How much of a game's growth he takes home, from his grade: 85 and up all of it, a 70 (an ordinary game) QUALITY_70
 * of it, sliding down to QUALITY_MIN for a bad one. This is what makes a well-played career reach its ceilings and
 * an average one fall short.
 */
export const QUALITY_70 = 0.45;
export const QUALITY_MIN = 0.25;
export const playQuality = (grade: number) => Math.max(QUALITY_MIN, Math.min(1, QUALITY_70 + ((grade - 70) / 15) * (1 - QUALITY_70)));

/** The age the body starts to go. From then on games stop building speed and strength: `phy` growth is 0. */
export const fadeAge = (pos: CareerPos) => (FADE[pos] ?? FADE_ELSE).from;
export const bodyBuilds = (pos: CareerPos, age: number) => age < fadeAge(pos);

/**
 * The size of each growth group, by position, so that a well-played career reaches its ceilings around 26
 * (docs/career/PLAN.md). Worked out by scripts/careers.ts from measured games; rerun it after changing what a down
 * hands out (down.ts), the shares above, or the core's cost of a point (career/math.ts `need`).
 */
export const GAIN: Partial<Record<CareerPos, Record<string, number>>> = {
  QB: { phy: 0.42, men: 0.2, pass: 0.14, arm: 0.27, run: 1.68 },
  RB: { phy: 0.35, men: 0.47, blk: 0.72, run: 0.17, rec: 0.22 },
  WR: { phy: 0.5, men: 0.42, rec: 0.21, blk: 0.04, run: 2.16 },
  TE: { phy: 0.6, men: 0.54, rec: 0.21, blk: 1.19, run: 1.52 },
  EDGE: { phy: 0.58, men: 0.25, rund: 0.47, rush: 0.37, ball: 1.47, cov: 2.67 },
  LB: { phy: 0.56, men: 0.23, rund: 0.4, ball: 0.45, rush: 2.47, cov: 0.23 },
  CB: { phy: 0.53, men: 0.18, rund: 0.4, ball: 0.3, cov: 0.21 },
  S: { phy: 0.54, men: 0.15, rund: 0.39, ball: 0.4, rush: 4.44, cov: 0.4 },
};
/** `age` given: the body group pays nothing once he is at the age it starts to go. */
export const gainOf = (pos: CareerPos, group: string, age?: number) => (group === "phy" && age !== undefined && !bodyBuilds(pos, age) ? 0 : (GAIN[pos]?.[group] ?? 1));

/**
 * What one full game as a starter hands out before `playQuality` and `GAIN`, by position: the average of real games
 * played by the scripted thumb (scripts/measured.json; `careers.ts measure` remakes it). Paste new numbers here
 * after a `measure`.
 */
export const PER_GAME: Partial<Record<CareerPos, Record<string, number>>> = {
  QB: { arm: 10.2, men: 9.8, pass: 31.8, phy: 7.0, run: 2.8 },
  RB: { blk: 3.1, men: 4.3, phy: 10.8, rec: 21.0, run: 28.6 },
  WR: { blk: 1.9, men: 4.3, phy: 6.5, rec: 29.0, run: 1.8 },
  TE: { blk: 2.0, men: 4.2, phy: 6.4, rec: 31.3, run: 2.1 },
  EDGE: { ball: 0.8, cov: 0.4, men: 7.5, phy: 6.8, rund: 6.8, rush: 8.9 },
  LB: { ball: 3.4, cov: 13.5, men: 9.9, phy: 6.7, rund: 8.7, rush: 1.6 },
  CB: { ball: 4.5, cov: 16.4, men: 9.4, phy: 6.0, rund: 6.2 },
  S: { ball: 3.7, cov: 6.9, men: 12.0, phy: 6.6, rund: 8.3, rush: 1.1 },
};

/**
 * A simulated game's growth, sized exactly like a played one, so a career that is simmed grows on the same clock
 * as one that is played (the core then takes its 30% off for Sim). `share` = how much of a starter's game he
 * played (0…1).
 */
export function simGrowth(pos: CareerPos, age: number, grade: number, share = 1): GrowthEvent[] {
  const q = playQuality(grade) * Math.max(0, Math.min(1, share));
  return Object.entries(PER_GAME[pos] ?? {})
    .map(([group, amount]) => ({ group, amount: Math.round(amount * q * gainOf(pos, group, age) * 100) / 100 }))
    .filter((e) => e.amount > 0);
}
