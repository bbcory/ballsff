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
  fin: { cls: 0.25, lay: 0.32, dnk: 0.25, pst: 0.18 },
  post: { pst: 0.55, cls: 0.3, str: 0.15 },
  sht: { mid: 0.4, tp: 0.42, ft: 0.18 },
  ft: { ft: 1 },
  ply: { hnd: 0.32, swb: 0.14, pac: 0.3, vsn: 0.24 },
  def: { idf: 0.3, pdf: 0.34, stl: 0.18, blk: 0.18 },
  reb: { orb: 0.42, drb: 0.58 },
  phy: { spd: 0.2, acc: 0.2, vrt: 0.2, str: 0.2, sta: 0.2 },
  feel: { [FEEL]: 1 },
};

/** The body: these stop growing first and are what age takes. Strength and stamina hold longer than the legs. */
export const PHYSICAL = ["spd", "acc", "vrt", "str", "sta"];

/**
 * Growth by age: quick to 23, slower to 27, a trickle to 30, then skill and reads only.
 * Fade (points a year off the legs): nothing to 29, then rising, so that by 34 they are 6 to 12 under their peak.
 * Bigs keep their legs a year less; guards' speed goes a touch later.
 */
export function ageCurve(pos: CareerPos, age: number): { gain: number; fade: number } {
  const big = pos === "C" || pos === "PF" ? 1 : 0;
  const gain = age <= 19 ? 1.25 : age <= 23 ? 1.25 - (age - 19) * 0.07 : age <= 27 ? 0.97 - (age - 23) * 0.13 : age <= 30 ? 0.45 - (age - 27) * 0.07 : 0.2;
  const start = 29 - big;
  const fade = age <= start ? 0 : Math.min(3.2, 0.9 + (age - start - 1) * 0.42);
  return { gain, fade };
}

export const GROWTH: GrowthTable = { groups: GROWTH_GROUPS, age: ageCurve, physical: PHYSICAL };
