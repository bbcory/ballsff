/**
 * Career · Basketball engine — how games turn into growth, and what age does.
 *
 * A game hands back GrowthEvents by group (`amount` 1 = one ordinary good play). The shared core turns an event
 * into progress on the attributes of that group by these shares, times the age multiplier, and never past a
 * ceiling. "feel" is the one group no builder point touches. The numbers are checked by
 * scripts/career-nba/careers.ts against the targets in docs/career/PLAN.md.
 * Pure.
 */
import type { CareerPos, GrowthTable } from "../../contract";
import { FEEL } from "./attrs";

/** Growth group → attribute → share of the event (each row adds up to 1). */
export const GROWTH_GROUPS: GrowthTable["groups"] = {
  fin: { cls: 0.25, lay: 0.3, dnk: 0.23, pst: 0.22 },
  post: { pst: 0.55, cls: 0.3, str: 0.15 },
  sht: { mid: 0.4, tp: 0.42, ft: 0.18 },
  ft: { ft: 1 },
  ply: { hnd: 0.32, swb: 0.14, pac: 0.3, vsn: 0.24 },
  def: { idf: 0.3, pdf: 0.34, stl: 0.18, blk: 0.18 },
  reb: { orb: 0.42, drb: 0.58 },
  phy: { spd: 0.2, acc: 0.2, vrt: 0.2, str: 0.2, sta: 0.2 },
  feel: { [FEEL]: 1 },
};

/**
 * What age takes: the legs (speed, acceleration, vertical, stamina) and everything that leans on them (speed with
 * the ball, dunking, lay-ups, finishing in traffic, staying in front of a man, protecting the paint, steals,
 * blocks, rebounds). Shooting, handle, passing, strength, the post game and feel never fade: an old player is a
 * shooter and a thinker who can't guard anyone.
 */
export const PHYSICAL = ["spd", "acc", "vrt", "sta", "swb", "dnk", "lay", "pdf", "stl", "blk", "orb", "cls", "idf", "drb"];

/**
 * What a game is worth to each position. The world's Sim pays growth from the box score, and a big man's box
 * score (rebounds, blocks) pays more than a guard's for the same quality of night, so guards are evened up here.
 * Set so an average-played career tops out about 85% of the way to its ceilings at every position
 * (scripts/career-nba/careers.ts).
 */
export const POS_GAIN: Record<string, number> = { PG: 1.34, SG: 1.3, SF: 1.17, PF: 1.12, C: 1.12 };

/**
 * Growth by age: quick to 23, a little slower to 27, falling away to 30, then next to nothing.
 * Fade (points a year off everything in `PHYSICAL`): nothing through 30, then 1.4 the first year and 1 more each
 * year after, up to 7. So he peaks from about 26 to 31, has lost a step at 32, is about 7 points down in the legs
 * by 34 and 22 down by 37: a role player who can still shoot. Heavy wear makes it faster (the shared core's rule).
 */
export function ageCurve(pos: CareerPos, age: number): { gain: number; fade: number } {
  const curve = age <= 19 ? 1.25 : age <= 23 ? 1.25 - (age - 19) * 0.07 : age <= 27 ? 0.97 - (age - 23) * 0.04 : age <= 30 ? 0.81 - (age - 27) * 0.2 : 0.2;
  const start = 30;
  const fade = age <= start ? 0 : Math.min(7, 1.4 + (age - start - 1) * 1);
  return { gain: curve * (POS_GAIN[pos] ?? 1), fade };
}

export const GROWTH: GrowthTable = {
  groups: GROWTH_GROUPS,
  age: ageCurve,
  physical: PHYSICAL,
  // How he plays (career/form.ts). `of`: what a lazy and a good scripted thumb answer of what is asked of them (scripts/gameday/career-marks-nba.ts).
  hand: {
    of: { PG: [0.73, 0.815], SG: [0.7, 0.795], SF: [0.695, 0.775], PF: [0.645, 0.695], C: [0.575, 0.625] },
    pace: [0.75, 1.4],
    shut: 9,
    // (What a center's thumb does isn't told apart yet: a good one and a lazy one answer about the same. So it costs him little.)
    shutAt: { C: 4 },
    // (A pro plays 82 games: each says little.)
    weigh: { hs: 0.2, college: 0.06, pro: 0.02 },
    full: 60,
  },
};
