/**
 * Park · the Lot, he is the passer: a button for every man he can throw to, as in TWO ON TWO (his number on it, a green ring while he is open, as the ring under him), beside the pull that
 * was always there. A tap is hard and flat, held for a moment it goes up high. No rule of its own: it presses what the pull and Deuce press (rebuild/play/sim.ts).
 */
import type { PlaySim } from "@/lib/rebuild/play/sim";

/** Prepared; turning it on is this one line. (Pages on this PC can look at it early with ?lot=throws; that is not in the app people get.) */
export const LOT_THROWS = { on: false };
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("lot=throws");
export const lotThrowsOn = (): boolean => LOT_THROWS.on || early();
/** Held longer than this it goes up (ms), as in TWO ON TWO. */
export const LOT_HELD = 260;
/** Under so many yards a high ball is a soft one: there is no room to get it up and down again. */
const SHORT = 24;

export interface LotTarget {
  id: string;
  /** The number on his back. */
  no: string;
  open: boolean;
}
type Sees = Pick<PlaySim, "targets" | "rings" | "phase" | "qb" | "ball">;
/** The men from left to right as they line up. It stays so for the whole down: a button never becomes another man's under the thumb. */
export const lotOrder = (s: Pick<PlaySim, "targets">): string[] => [...s.targets].sort((a, b) => a.x - b.x).map((e) => e.id);
/** Somebody who gets free later (the blocker, once nobody comes any more) stands before the others: theirs don't move. */
export const lotJoins = (s: Pick<PlaySim, "targets">, order: readonly string[]): string[] => [...s.targets.filter((e) => !order.includes(e.id)).map((e) => e.id), ...order];
/** What the buttons show now; null: he hasn't got the ball to throw. Before the snap nobody is open yet. */
export function lotTargets(s: Sees, order: readonly string[]): LotTarget[] | null {
  const lined = s.phase === "pre" || s.phase === "motion";
  if (!lined && (s.phase !== "live" || s.ball.held !== s.qb.id || s.ball.air)) return null;
  const by = new Map(s.targets.map((e) => [e.id, e]));
  const row = order.flatMap((id) => (by.has(id) ? [{ id, no: String(by.get(id)!.p.j ?? ""), open: !lined && s.rings[id] === 2 }] : []));
  return row.length ? row : null;
}
/** Lets go of a man's button after `held` ms: the ball is thrown to him, if he still has it to throw. */
export function lotThrow(s: Pick<PlaySim, "throwTo" | "qb" | "byId" | "phase">, id: string, held: number): boolean {
  const r = s.byId.get(id);
  if (!r || s.phase !== "live") return false;
  return !!s.throwTo(id, 0, [0, 0], held < LOT_HELD ? "bullet" : Math.hypot(r.x - s.qb.x, r.y - s.qb.y) < SHORT ? "touch" : "lob");
}
