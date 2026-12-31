/**
 * New franchises with `youth` on: a computer team that is rebuilding or out of it (its own `mode`) ranks a man under 24
 * ahead of a veteran (27 or older) at his kind of position who is no more than three points better. Pure.
 */
import { autoPlan, playValue, type RotationPlan } from "./rotation";
import type { NPlayer } from "./types";

export const YOUNG = 24;
export const VETERAN = 27;
export const CLOSE = 3;

const kind = (p: NPlayer) => (p.p === "PG" || p.p === "SG" ? "guard" : p.p === "SF" ? "wing" : "big");

/** How much the coach wants him, with the young men moved up. */
export function youthValue(avail: NPlayer[]): (p: NPlayer) => number {
  return (p) => {
    let v = playValue(p);
    if (p.age >= YOUNG) return v;
    for (const o of avail) if (o.age >= VETERAN && kind(o) === kind(p) && o.ovr - CLOSE <= p.ovr) v = Math.max(v, playValue(o) + 0.01);
    return v;
  };
}

export const youthPlan = (avail: NPlayer[]): RotationPlan => autoPlan(avail, 10, youthValue(avail));

/** The word that starts it: `?youth=2`, in the new look, when the franchise is made. */
export const youthWord = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("youth") === "2";
