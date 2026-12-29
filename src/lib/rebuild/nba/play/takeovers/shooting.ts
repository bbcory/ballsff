/**
 * Rebuild NBA · Gameday — the three shooting takeovers, each with its own thing. Pure. How to build one: base.ts.
 *
 * Automatic (sig.zone): his spots. Tough Shot Maker (hot.sht): he hangs until the hand comes down. From Anywhere (pure.sht): range to half court. The gold and every contest stay what they are for everybody.
 */
import { GOLD } from "@/lib/park/game/gold";
import type { Ent, HoopSim, ShotState } from "../sim";
import { SHOT } from "../shot";
import { CT, rimDist } from "../court";
import { anew, owns, rare, type Kind } from "./base";

/** Automatic: how many places can be lit, how wide one is by how rare his is (feet, Bronze and Legend), nearer than this to an old one it is the same one, and how much closer they stand to him there. */
export const SPOTS = { most: 3, r: [3, 4.2], same: 5, crowd: 0.8 } as const;
/** The places he has made one from tonight, the last one last; `up`: where the one in the air was let go. Kept while it is off too: they light when it comes on. */
const MADE = new WeakMap<HoopSim, { at: [number, number][]; up: [number, number] | null }>();
const his = (sim: HoopSim, e: Ent): boolean => e.pl.id === sim.career?.id && e.team === sim.career.team && e.pl.cx?.sig === "sig.zone" && anew(sim, "sig.zone");
/** He has let one go (sim.ts). */
export function letsGo(sim: HoopSim, e: Ent, kind: string): void {
  if (!his(sim, e)) return;
  const m = MADE.get(sim) ?? { at: [], up: null };
  m.up = kind === "jumper" ? [e.x, e.y] : null;
  MADE.set(sim, m);
}
/** It went in: that place is his. */
export function wentIn(sim: HoopSim, e: Ent, kind: string): void {
  const m = his(sim, e) && kind === "jumper" ? MADE.get(sim) : undefined;
  if (!m?.up) return;
  const up = m.up;
  m.at = [...m.at.filter(([x, y]) => Math.hypot(x - up[0], y - up[1]) > SPOTS.same), up].slice(-SPOTS.most);
  m.up = null;
}
const wideOf = (e: Ent): number => SPOTS.r[0] + (SPOTS.r[1] - SPOTS.r[0]) * rare(e);
/** Automatic: he stands in one of his places. There the green edge beside the gold counts like the gold. (The gold gets no wider, and a hand in his face makes both smaller, as always.) */
export const inSpot = (sim: HoopSim, e: Ent): boolean => owns(sim, e, "sig.zone") && !!MADE.get(sim)?.at.some(([x, y]) => Math.hypot(x - e.x, y - e.y) <= wideOf(e));
/** They see the places too: what is left of the room his man gives him there. */
export const crowds = (sim: HoopSim, h: Ent): number => (inSpot(sim, h) ? SPOTS.crowd : 1);

/** Tough Shot Maker: how many steps later the second gold comes, how wide it is against the first by how rare his is (Bronze, Legend), and what it takes out of his legs. */
export const HANG = { steps: 22, gold: [0.55, 0.75], legs: 0.03 } as const;
/**
 * Tough Shot Maker: his thumb is still down when the first gold and its edge are gone, so he stays up there, once, and a second, smaller gold comes. The hand in his
 * face counts as always (gold.ts `bothered`): it is only that the man it belongs to is on his way down by then. Another one can still come.
 */
export function staysUp(sim: HoopSim, e: Ent, s: ShotState): void {
  if (s.hung || s.rel >= 0 || s.auto || s.kind !== "jumper" || !s.gold || !owns(sim, e, "hot.sht")) return;
  if (s.t <= s.ideal + s.gold.mid + s.gold.n / 2 + GOLD.edge) return;
  s.hung = HANG.steps;
  s.ideal += HANG.steps;
  const legs = sim.energy[e.team];
  legs[e.ri] = Math.max(0, (legs[e.ri] ?? 1) - HANG.legs);
}
/** What is left of the gold the second time. */
export const second = (e: Ent, s: ShotState): number => (s.hung ? HANG.gold[0] + (HANG.gold[1] - HANG.gold[0]) * rare(e) : 1);
/** Where in his jump he is: while he hangs, at the top of it. */
export const inAir = (s: ShotState): { t: number; ideal: number } => {
  if (!s.hung) return s;
  const top = s.ideal - s.hung;
  return { t: s.t <= top ? s.t : s.t < s.ideal ? top : s.t - s.hung, ideal: top };
};
/** From Anywhere, and he is somewhere it counts: past where a three gets harder, on this side of half court (from behind it a heave stays a heave). */
const far = (sim: HoopSim, e: Ent): boolean => e.y <= CT.half && rimDist(e.x, e.y) > SHOT.deepFrom && owns(sim, e, "pure.sht");
/**
 * From Anywhere: where his shot counts from. From way out it is worth what it is worth a step behind the line, straight in from where he stands: never more. A hand in
 * his face, his feet and his timing cost what they always cost.
 */
export function shotFrom(sim: HoopSim, e: Ent): readonly [x: number, y: number] {
  if (!far(sim, e)) return [e.x, e.y];
  const k = SHOT.deepFrom / rimDist(e.x, e.y);
  return [CT.rimX + (e.x - CT.rimX) * k, CT.rimY + (e.y - CT.rimY) * k];
}
/** How far that is. */
export const farAs = (sim: HoopSim, e: Ent, dist: number): number => (dist > SHOT.deepFrom && far(sim, e) ? SHOT.deepFrom : dist);
/** From Anywhere: his man can't wait for him at the line any more. */
export const comesOut = (sim: HoopSim, h: Ent): boolean => h.y <= CT.half && owns(sim, h, "pure.sht");

export const SHOOTING: Kind = {
  sights(sim, me, id) {
    if (id === "sig.zone") return me.side === 0 ? (MADE.get(sim)?.at ?? []).map(([x, y]) => ({ k: "spot" as const, x, y, r: wideOf(me) })) : [];
    if (id !== "pure.sht" || me.side !== 0) return [];
    // (Lit from the moment his team has it, so he sees where he may; brighter with him in it and the ball in his hands.)
    const has = sim.ball.state === "held" && sim.ball.holder === me.i;
    return [{ k: "zone", r: SHOT.deepFrom, at: has && far(sim, me) ? rimDist(me.x, me.y) : 0 }];
  },
};
