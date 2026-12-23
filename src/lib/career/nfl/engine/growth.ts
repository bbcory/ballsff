/**
 * Career · Football · how playing turns into ratings. The shared core applies this table: a game hands back growth
 * events ("rec", 1.4), each event's amount is split over that group's attributes by these shares, then scaled by age.
 * The numbers are checked by scripts/careers.ts against the targets in docs/career/PLAN.md.
 */
import type { CareerPos, GrowthTable } from "../../contract";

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

/** The age the body starts to go, by position: backs first, quarterbacks last. */
const FADE_AT: Partial<Record<CareerPos, number>> = { QB: 29, RB: 27, WR: 28, TE: 28, EDGE: 28, LB: 28, CB: 28, S: 28 };

export const growth: GrowthTable = {
  groups: GROWTH_GROUPS,
  physical: PHYSICAL,
  age(pos, age) {
    // Fast through 23, slower to 27, steady to 30, then a trickle: skill and reads never stop, they just slow down.
    const gain = age <= 23 ? 1 : age <= 27 ? 1 - (age - 23) * 0.1 : age <= 30 ? 0.6 - (age - 27) * 0.05 : Math.max(0.2, 0.45 - (age - 30) * 0.05);
    const from = FADE_AT[pos] ?? 28;
    const years = age - from;
    // A point a year for three years, a point and a half for three more, then two.
    const fade = years < 0 ? 0 : years < 3 ? 1 : years < 6 ? 1.5 : 2;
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
export const fadeAge = (pos: CareerPos) => FADE_AT[pos] ?? 28;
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
