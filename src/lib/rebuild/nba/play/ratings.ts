/**
 * Rebuild NBA · Gameday — what a Career man's own ratings do in the arcade game that a person can feel. Pure.
 *
 * Every one is for the person's own man, in a career game with the arcade rules, and nowhere else: today's games, the franchise, solo and
 * online keep their formulas. Each is one plain thing, so that nothing he can put points in does nothing.
 */
import { fineOf } from "./career";
import { clamp, rimDist } from "./court";
import { crowd, PLAYS2 } from "./plays";
import { readShot, type ShotRead } from "./shot";
import type { Ent, HoopSim } from "./sim";
import { FULL, taking } from "./takeover";
import { ARC } from "./arcade";

export const FEEL = {
  /** Stamina: how much quicker or slower he tires for each point away from 78, and the least and most of it. */
  tires: [0.028, 0.45, 1.55],
  /** His legs (1 fresh, 0 empty) where it starts to show, and where it is all there. (A coach sits him at 0.26.) */
  legs: [0.62, 0.26],
  /** All there: what it takes off his speed, his jump, his jump shot (make chance) and his perfect window (steps). */
  /**
   * The others, by the point away from an ordinary good man's. Make chances are added to what the shot was worth before.
   * lay: any lay-up. cls: close in and standing. pst: with a man on him inside fifteen feet, for how covered he is. dnk: a dunk through each
   * man who is home. str: at the rim, for how covered he is. mid, tp: jump shots from there.
   */
  mid: 75,
  lay: 0.004,
  cls: 0.006,
  pst: 0.009,
  dnk: 0.006,
  /** Over somebody who is home a smaller man has it harder: from this height (inches) down, by the inch, for each man. */
  small: [80, 0.035],
  str: 0.008,
  /** A good close shot is good with a man on him too: added for how covered he is, by the point over the first number. */
  over: [70, 0.011],
  shot: [0, 0.0035, 0.0025],
  /** How good a dunker he has to be (his jump counts for some of it) to throw it down with one man home, and with more. Otherwise he lays it up. */
  jams: [74, 86],
  /** What he takes off a shot near him: at the rim (idf) and his own man's jump shot (pdf). */
  idf: 0.009,
  pdf: 0.007,
  /** First step (acc): how quickly he gets going, how much longer the quick step out of a move lasts, and how much faster it is. */
  acc: [0.02, 0.03, 0.011],
  /** Jumping (vrt): feet. */
  vrt: 0.03,
  /** Speed with the ball (swb): share of his speed. */
  swb: 0.006,
  /** Passing: how much faster it gets there (feet a second) and what a pass on the money adds to the shot (pac); steps his man is late (vsn). */
  pac: [0.7, 0.003],
  vsn: 1.2,
  /** And what a teammate's shot off his pass is worth, because he saw him before anybody else did (vsn). */
  sees: 0.006,
  /** First step (acc): how many steps further behind any move toward the basket or across leaves his man. */
  gone: 0.4,
  /** His pull on a rebound at each end, on top of what it was. */
  board: 0.6,
  /**
   * A jump timed right that sends it back, and a reach timed right that comes away with it: the share of the ordinary odds he has at 90, what
   * each point is worth, and (blocks) each inch over 6-5. A guard at 90 with a good thumb gets about one and a half blocks and three steals.
   */
  swat: [0.3, 0.006, 0.07],
  pick: [1.03, 0.012],
  tired: { speed: 0.11, jump: 0.16, shot: 0.12, window: 0.8 },
} as const;

/** He is the person's own man in an arcade career. */
export const isHim = (sim: HoopSim, e: Ent): boolean => sim.career !== null && sim.arc !== null && e.team === sim.career.team && e.pl.id === sim.career.id && !!e.pl.cx;

/** And made in the builder where every rating counts (`CareerExt.feel`). */
const full = (sim: HoopSim, e: Ent): boolean => isHim(sim, e) && !!e.pl.cx!.feel;

/** Stamina: how fast his legs go against an ordinary man's. (Somebody made before it did anything tires like an 80 at the worst.) */
export const tiring = (e: Ent): number => {
  const sta = fineOf(e.pl).sta;
  return clamp(1 - ((e.pl.cx?.feel ? sta : Math.max(sta, 80)) - 78) * FEEL.tires[0], FEEL.tires[1], FEEL.tires[2]);
};
/** How tired he is where it shows: 0 = fine, 1 = running on nothing. */
export function tired(sim: HoopSim, e: Ent): number {
  if (!isHim(sim, e)) return 0;
  const legs = sim.energy[e.team][e.ri] ?? 1;
  return clamp((FEEL.legs[0] - legs) / (FEEL.legs[0] - FEEL.legs[1]), 0, 1);
}

/** Points above (or below) an ordinary good man, for the person's own man; 0 for everybody else. */
const over = (sim: HoopSim, e: Ent, v: number) => (full(sim, e) ? v - FEEL.mid : 0);

/** What kind of shot it is for him, and what his own finishing and shooting make of it. */
export function hisShot(sim: HoopSim, e: Ent, r: ShotRead, open: number, speed: number, toward: number, lob: boolean): ShotRead {
  const take = lob ? null : taking(sim, e);
  if (take === "fin" || (take === "sht" && r.kind === "jumper")) {
    // (A takeover at full power, takeover.ts: he goes up from further out whoever is there; a hand in his face is nothing.)
    const f = fineOf(e.pl);
    const T = FULL.fin.legs;
    const x = readShot(e.pl.a, e.pl.ht, e.x, e.y, take === "fin" ? Math.max(open, 0) : Math.max(open, FULL.sht.open), speed, toward, false, take === "fin" ? { ...f, dnk: Math.min(99, f.dnk + T), vrt: Math.min(99, f.vrt + T) } : e.pl.cx?.f, ARC.reach);
    if (take === "fin" ? x.spot === 0 : x.kind === "jumper") x.base = clamp(x.base + FULL[take].make, 0.01, 0.985);
    return x;
  }
  if (!full(sim, e)) return r;
  const f = fineOf(e.pl);
  const home = r.spot === 0 && !lob ? crowd(sim, e) : 0;
  const covered = Math.max(0, -open);
  const worth = (x: ShotRead) => {
    let add = 0;
    if (x.kind === "dunk") add += home * ((f.dnk - FEEL.mid) * FEEL.dnk - Math.max(0, FEEL.small[0]! - e.pl.ht) * FEEL.small[1]!);
    else if (x.kind === "layup") add += (f.lay - FEEL.mid) * FEEL.lay;
    else add += ((x.spot === 1 ? e.pl.a.mid : e.pl.a.tp) - FEEL.mid) * FEEL.shot[x.spot]!;
    if (x.kind !== "dunk" && speed < 6 && x.dist < 6) add += (f.cls - FEEL.mid) * FEEL.cls + covered * Math.max(0, f.cls - FEEL.over[0]!) * FEEL.over[1]!;
    if (x.kind !== "dunk" && speed < 6 && x.dist < 15) add += covered * (f.pst - FEEL.mid) * FEEL.pst;
    if (x.spot === 0) add += covered * (f.str - FEEL.mid) * FEEL.str;
    return x.base + add;
  };
  if (r.kind === "dunk" && home > 0) {
    const lay = readShot(e.pl.a, e.pl.ht, e.x, e.y, open, speed, toward, false, { ...f, vrt: 25, dnk: 25 }, 0);
    // (Going up through people costs a dunk more than a lay-up: sim.ts readAt. He knows that as well.)
    if (f.dnk + (f.vrt - FEEL.mid) * 0.4 < FEEL.jams[home > 1 ? 1 : 0]! || worth(r) - home * PLAYS2.through * 0.4 < worth(lay) - 0.03) r = lay;
  }
  r.base = clamp(worth(r), 0.01, 0.985);
  return r;
}
/** What he takes off somebody else's shot by being there. */
export function hisDefense(sim: HoopSim, e: Ent, r: ShotRead): number {
  const me = sim.career && sim.arc ? sim.me() : null;
  if (!me || me.side === e.side || me.stun > 0 || !full(sim, me)) return 0;
  const d = Math.hypot(me.x - e.x, me.y - e.y);
  if (r.spot === 0 && d < 6.5 && rimDist(me.x, me.y) < 10) return (me.pl.a.idf - FEEL.mid) * FEEL.idf;
  return r.kind === "jumper" && e.man === me.i && d < 6 ? (me.pl.a.pdf - FEEL.mid) * FEEL.pdf : 0;
}
/** First step: what his getting going is worth against the ordinary game's, and the quick step out of a move. */
export const starts = (sim: HoopSim, e: Ent): number => 1 + over(sim, e, fineOf(e.pl).acc) * FEEL.acc[0];
export const firstStep = (sim: HoopSim, e: Ent): number => clamp(1 + over(sim, e, fineOf(e.pl).acc) * FEEL.acc[1], 0.4, 1.8);
export const bursts = (sim: HoopSim, e: Ent): number => (e.burst > 0 ? 1 + over(sim, e, fineOf(e.pl).acc) * FEEL.acc[2] : 1);
export const swatter = (sim: HoopSim, e: Ent): number => (full(sim, e) ? clamp((FEEL.swat[0] + (e.pl.a.blk - 90) * FEEL.swat[1]) * clamp(1 + (e.pl.ht - 77) * FEEL.swat[2], 0.6, 1.6), 0.05, 0.7) : 1);
export const picker = (sim: HoopSim, e: Ent): number => (full(sim, e) ? clamp(FEEL.pick[0] + (e.pl.a.stl - 90) * FEEL.pick[1], 0.45, 1.15) : 1);
export const springs = (sim: HoopSim, e: Ent): number => over(sim, e, fineOf(e.pl).vrt) * FEEL.vrt;
export const handles = (sim: HoopSim, e: Ent): number => clamp(1 + over(sim, e, fineOf(e.pl).swb) * FEEL.swb, 0.8, 1.12);
export const zips = (sim: HoopSim, e: Ent): number => over(sim, e, fineOf(e.pl).pac) * FEEL.pac[0];
/** A pass on the money, or one the shooter has to reach for. */
export const onTheMoney = (sim: HoopSim, passer: Ent): number => over(sim, passer, fineOf(passer.pl).pac) * FEEL.pac[1] + over(sim, passer, fineOf(passer.pl).vsn) * FEEL.sees;
/** How much further behind his first step leaves his man (steps of a sixtieth). */
export const leaves = (sim: HoopSim, e: Ent): number => over(sim, e, fineOf(e.pl).acc) * FEEL.gone;
export const seesIt = (sim: HoopSim, e: Ent): number => Math.round(over(sim, e, fineOf(e.pl).vsn) * FEEL.vsn);
export const boards = (sim: HoopSim, e: Ent): number => over(sim, e, e.side === 0 ? e.pl.a.orb : e.pl.a.drb) * FEEL.board;
