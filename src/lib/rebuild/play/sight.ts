/**
 * Arcade career: what a player's ratings do that no formula had for them (the builder's rule: nothing he sets may make no difference). Only for the
 * one man the person plays (`DownSetup.rated`), so today's game, franchise and everybody else's numbers stay exactly what they were. Pure.
 *
 * Vision: the lane. A copy of the down is run a second ahead in each of seven directions (ahead.ts: the real one is never touched), and the one that
 * gains most is the lane, so running where it is really pays. A back who sees well has it shown almost as he gets the ball, a poor one late or never;
 * and his blockers hold a little longer for a man who runs there, because he sets them up. One direction a step: seven at once would be felt on a phone.
 */
import { copyOf } from "./ahead";
import type { PlaySim } from "./sim";

export interface Lane {
  /** Which way (radians, 0 = straight upfield, + = right). */
  a: number;
  /** Where he would run, from his feet on: for the light on the grass. */
  path: [number, number][];
}
/** Seconds after the snap that he sees it. Never = Infinity. */
export const laneAfter = (vis: number) => (vis < 62 ? Infinity : Math.max(0.2, 0.35 + (90 - vis) * 0.04));
/** How much slower the men blocked near his lane get free while he runs there: 0 to 0.45 of the time. */
export const laneHold = (vis: number) => Math.max(0, Math.min(0.45, (vis - 60) * 0.014));
/** Past the first men there is nothing left to set up. */
export const LANE_ENDS = 7;

const WAYS = [0, -20, 20, -40, 40, -60, 60].map((d) => (d * Math.PI) / 180);
/** How far ahead he looks, and how much of that he goes that way before he turns upfield (steps). */
const LOOK = 54, GO = 30;

export class LaneFinder {
  lane: Lane | null = null;
  private k = 0;
  private top = -Infinity;
  private best: Lane | null = null;
  /** One direction tried; every seventh step he makes up his mind. */
  look(sim: PlaySim, id: string, width: number) {
    const a = WAYS[this.k]!;
    const c = copyOf(sim);
    if (!c) return;
    c.o.rated = undefined;
    c.steerDir(Math.sin(a), Math.cos(a));
    const me = c.byId.get(id)!;
    const path: [number, number][] = [[me.x, me.y]];
    for (let i = 1; i <= LOOK && !c.result; i++) {
      if (i === GO) c.steerDir(0, 1);
      c.step();
      if (i % 9 === 0 && c.ball.held === id) path.push([me.x, me.y]);
    }
    // (He doesn't change his mind for half a yard, and the sideline is no lane.)
    const gain = (c.result ? c.result.yards - 1.5 : me.y + me.vy * 0.25) + (this.lane?.a === a ? 0.6 : 0) - (Math.min(me.x, width - me.x) < 2 ? 1 : 0);
    if (gain > this.top) [this.top, this.best] = [gain, { a, path }];
    if (++this.k < WAYS.length) return;
    [this.lane, this.k, this.top, this.best] = [this.best, 0, -Infinity, null];
  }
}
