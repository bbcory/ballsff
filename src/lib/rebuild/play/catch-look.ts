/**
 * Jump In — what kind of catch it is. The down uses it to name the catch once it's made; the 3D stage uses it a third
 * of a second earlier, while the ball is still coming down, so the receiver is already going up (or laying out) for it
 * when it arrives. One place, so the move he starts is the catch that gets called.
 */
import { FIELD_W } from "./design";
import type { Ent, PlaySim, ThrowKind } from "./sim";

export type CatchLook = "dive" | "jump" | "onehand" | "toe" | "traffic" | "stride" | "hands";

/** Seconds before the ball arrives that he starts going for it. */
export const CATCH_LEAD = 0.36;

export function catchLook(c: { dR: number; contested: boolean; kind: ThrowKind; x: number; y: number; hands: number; /** One who goes up for everything. */ up?: boolean; /** His takeover keeps his feet in here (`toesIn`). */ toes?: boolean }): CatchLook {
  return c.dR > 1.7 ? "dive"
    : c.toes ? "toe"
    : (c.contested || c.up) && c.kind !== "bullet" ? "jump"
    : c.dR > 1.15 && c.hands >= 86 ? "onehand"
    : c.x < 3.2 || c.x > FIELD_W - 3.2 ? "toe"
    : c.contested ? "traffic"
    : c.y >= 16 ? "stride"
    : "hands";
}

/** Sideline King, Back Line (takes/rec.ts): the ball comes down so near the line that it is about his feet. */
export function toesIn(sim: PlaySim, r: Ent, x: number, y: number): boolean {
  const t = sim.feetIn(r.id);
  return !!t && ((t.side !== undefined && Math.min(x, FIELD_W - x) < t.side) || (t.back !== undefined && sim.o.los + y > 110 - t.back));
}

/** How long he needs to come down with it before anything else can happen to him (seconds). */
export const SECURE: Record<CatchLook, number> = { dive: 0.5, jump: 0.42, onehand: 0.3, toe: 0.32, traffic: 0.34, stride: 0, hands: 0 };

/** The catch that's about to happen, from where everyone is right now (positions only, so it works on a watching phone and in a replay). */
export function comingCatch(sim: PlaySim): { to: Ent; look: CatchLook; by: Ent | null; left: number } | null {
  const air = sim.ball.air;
  const to = air ? sim.byId.get(air.to) : undefined;
  if (!air || !to) return null;
  const left = Math.max(0, air.dur - air.t);
  // Where a man will be when it lands if he keeps closing on the spot at the speed he's going.
  const gap = (e: Ent) => Math.max(0, Math.hypot(e.x - air.x1, e.y - air.y1) - Math.hypot(e.vx, e.vy) * left);
  let by: Ent | null = null;
  let near = air.y1 > 18 ? 2.3 : 1.9;
  for (const e of sim.ents) {
    if (e.side === to.side || e.pose === "rush" || e.pose === "down") continue;
    const d = gap(e);
    if (d < near) [by, near] = [e, d];
  }
  return { to, look: catchLook({ dR: gap(to), contested: !!by, kind: air.kind, x: air.x1, y: air.y1, hands: to.p.a.cth ?? 70, up: to.p.way === "up", toes: toesIn(sim, to, air.x1, air.y1) }), by, left };
}
