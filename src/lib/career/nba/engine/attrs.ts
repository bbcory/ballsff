/**
 * Career · Basketball engine — the 22 builder attributes and how they become the game engine's 14.
 *
 * The league (sims, real players, trades, overall) runs on 14 skills (`NAttrs`). A created player has 22 plus
 * "feel" (`iq`), which no builder point buys: it only grows from games and film. `to14` is the one place the 22
 * are folded down, so a created player sits on the same 0–99 scale as everybody else in the league. In a career
 * game the engine also reads the 22 directly where they say more than the 14 do (see play/career.ts).
 * Pure.
 */
import type { Ratings } from "../../contract";
import { HOOPS_ATTRS, type HoopsAttr, type HoopsPos } from "../../contract";
import { overallOf, weighted } from "@/lib/rebuild/nba/ratings";
import { clamp, type NAttrs, type NTend } from "@/lib/rebuild/nba/types";

/** Feel for the game. Kept beside the 22 in `now` and `ceil`; grows only from the "feel" growth group. */
export const FEEL = "iq";
/** What `overall` assumes for feel when a build has none yet (a ceiling being drawn on the builder screen). */
export const FEEL_AT_PEAK = 86;

export const ATTR_NOTE: Record<HoopsAttr, string> = {
  cls: "Shots within a few feet when he isn't driving: hooks, putbacks, standing lay-ups.",
  lay: "Lay-ups on the move, through contact and around a big man.",
  dnk: "How far out he can take off and whether he finishes over people.",
  pst: "Back-to-the-basket moves and holding his spot on the block.",
  mid: "Jump shots inside the arc, pull-ups and fades.",
  tp: "Threes, and how big his timing window is out there.",
  ft: "Free throws.",
  hnd: "Keeping the ball under pressure and how far a dribble move takes him.",
  swb: "How much of his speed he keeps while dribbling.",
  pac: "How hard and how true his passes are, and how many get picked off.",
  vsn: "Seeing the open man: which passes are there for him and how early.",
  idf: "Holding the paint and bothering shots at the rim.",
  pdf: "Staying in front of his man and bothering jump shots.",
  stl: "Strips on the ball and getting into passing lanes.",
  blk: "Getting a piece of shots.",
  orb: "Getting to his own team's misses.",
  drb: "Finishing a stop with the ball.",
  spd: "Top speed without the ball.",
  acc: "How fast he gets to top speed, and stops.",
  vrt: "How high he gets: dunks, blocks, rebounds and contests.",
  str: "Winning body contact: finishing through it, screens, post position.",
  sta: "How long his legs last before everything else drops.",
};

const top4 = (a: number, b: number, c: number, d: number) => {
  const v = [a, b, c, d].sort((x, y) => y - x);
  return v[0]! * 0.4 + v[1]! * 0.3 + v[2]! * 0.2 + v[3]! * 0.1;
};

/**
 * The engine's 14 from the 22 (+ feel).
 * - finishing = his four finishing skills, best one counting most (a center's hook and a guard's lay-up are both finishing)
 * - ball handling = handle 70%, speed with ball 30%
 * - passing = pass accuracy 55%, vision 45%
 * - athleticism = speed 32%, acceleration 26%, vertical 24%, strength 18%
 * - mid-range, three, free throw, both boards, both defenses, steal, block: straight across
 * - feel = `iq` (missing = `feel`)
 */
export function to14(r: Ratings, feel = FEEL_AT_PEAK): NAttrs {
  const a = to14f(r, feel);
  for (const k of Object.keys(a) as (keyof NAttrs)[]) a[k] = clamp(Math.round(a[k]), 25, 99);
  return a;
}

/** The same, not rounded (for comparing builds a point apart). */
export function to14f(r: Ratings, feel = FEEL_AT_PEAK): NAttrs {
  const g = (k: HoopsAttr) => r[k] ?? 40;
  const rd = (v: number) => v;
  return {
    ins: rd(top4(g("cls"), g("lay"), g("dnk"), g("pst"))),
    mid: rd(g("mid")),
    tp: rd(g("tp")),
    ft: rd(g("ft")),
    hnd: rd(g("hnd") * 0.7 + g("swb") * 0.3),
    pas: rd(g("pac") * 0.55 + g("vsn") * 0.45),
    orb: rd(g("orb")),
    drb: rd(g("drb")),
    idf: rd(g("idf")),
    pdf: rd(g("pdf")),
    stl: rd(g("stl")),
    blk: rd(g("blk")),
    ath: rd(g("spd") * 0.32 + g("acc") * 0.26 + g("vrt") * 0.24 + g("str") * 0.18),
    iq: rd(r[FEEL] ?? feel),
  };
}

/** Overall on the league's own scale. */
export const overall22 = (r: Ratings, pos: HoopsPos, feel = FEEL_AT_PEAK) => overallOf(to14(r, feel), pos);

/** Overall before rounding (the league's own stretch and shift: ratings.ts). */
export const overallF = (r: Ratings, pos: HoopsPos, feel = FEEL_AT_PEAK) => weighted(to14f(r, feel), pos) * 1.12 - 1.6;

/**
 * How he plays, worked out from what he is good at (the league's four tendencies): how much of the offense he
 * uses, the share of his shots that are threes, the share of his twos at the rim, how often he draws fouls.
 */
export function tendOf(r: Ratings, pos: HoopsPos): NTend {
  const a = to14(r, r[FEEL] ?? 70);
  const big = pos === "C" ? 1 : pos === "PF" ? 0.6 : pos === "SF" ? 0.25 : 0;
  const ovr = overallOf(a, pos);
  const score = Math.max(a.ins, a.mid, a.tp);
  return {
    us: clamp(Math.round(30 + (ovr - 62) * 1.1 + (a.hnd - 65) * 0.2 + (score - 75) * 0.5), 22, 88),
    t3: clamp(Math.round(41 - big * 19 + (a.tp - 72) * 0.75 - (a.ins - 78) * 0.3), 0, 72),
    rim: clamp(Math.round(42 + big * 26 + (a.ins - a.mid) * 0.6), 20, 94),
    fd: clamp(Math.round(34 + ((r["lay"] ?? 50) - 70) * 0.35 + ((r["str"] ?? 50) - 70) * 0.3 + ((r["dnk"] ?? 50) - 70) * 0.2), 8, 95),
  };
}

/** Feel by age for a player who has only played (nothing studied): 17 → 42, about 5 a year to 22, then slower. */
export const feelAt = (age: number) => Math.round(clamp(age <= 22 ? 42 + (age - 17) * 5 : 67 + (age - 22) * 4.75, 38, FEEL_AT_PEAK));
/** His feel today: what he has earned, and never less than his years alone would have taught him. */
export const feelOf = (now: Ratings, age: number) => Math.max(now[FEEL] ?? 0, feelAt(age));

export const isHoopsAttr = (k: string): k is HoopsAttr => (HOOPS_ATTRS as string[]).includes(k);
