/**
 * One on one at the Cage: the next man comes in. The game hasn't begun and waits for him (the door holds the clock); he jogs the last few
 * steps to his spot and stands there the way he always does, looking at his man. So how he plays is to be seen before the first ball.
 * Only drawn: the game has him on his spot all along.
 */
import type { Ent } from "@/lib/rebuild/nba/play/sim";

export const COMES = {
  /** Seconds, all of it. */
  secs: 1.2,
  /** The part of it he is on his way: the rest is his stance. */
  way: 0.6,
  /** Feet he comes (as many as a phone held upright still shows). */
  from: 9,
  /** Called off by a tap, he is on his spot in about this long (seconds). */
  hurry: 0.07,
} as const;

/** How far he still has to go (0…1 of the way), at `u` of the whole. He slows down into his spot. */
export const togo = (u: number): number => {
  const k = Math.max(0, 1 - Math.max(0, u) / COMES.way);
  return k * k * (2 - k);
};

export class ComesIn {
  private way: readonly [number, number] = [1, 0];
  private left = 0;
  private was = 0;
  private man: Ent | null = null;
  /** `u`: how far into it (0…1), null = nobody comes. `has`: he has the ball, and comes from the side with it; else from under the basket, so that he is never behind his man on the way. */
  step(u: number | null, e: Ent, dt: number, has: boolean): Ent | null {
    if (u !== null && !this.man) this.way = has ? [1, 0] : [0, -1];
    if (u === null && this.left < 0.02) return (this.man = null);
    this.was = this.man ? this.left : togo(u ?? 1);
    this.left = u === null ? this.left * Math.exp(-dt / COMES.hurry) : togo(u);
    const v = dt > 0 ? ((this.left - this.was) * COMES.from) / dt : 0;
    return (this.man = { ...e, x: e.x + this.way[0] * COMES.from * this.left, y: e.y + this.way[1] * COMES.from * this.left, vx: u === null ? 0 : this.way[0] * v, vy: u === null ? 0 : this.way[1] * v });
  }
}
