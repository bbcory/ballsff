/**
 * Arcade career: what a player's ratings do that no formula had for them (the builder's rule: nothing he sets may make no difference). Only for the
 * one man the person plays (`DownSetup.rated`), so today's game, franchise and everybody else's numbers stay exactly what they were. Pure.
 *
 * Vision: the lane. Of seven directions the one that looks best at a glance (`glance`, and the switch LANE). A back who sees well has it shown almost as he gets the ball, a poor one late or never;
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
/** How much slower the men blocked near his lane get free while he runs there: 0 to 0.3 of the time. */
export const laneHold = (vis: number) => Math.max(0, Math.min(0.3, (vis - 60) * 0.0095));
/** Past the first men there is nothing left to set up. */
export const LANE_ENDS = 7;

const WAYS = [0, -20, 20, -40, 40, -60, 60].map((d) => (d * Math.PI) / 180);
/** How far ahead he looks, and how much of that he goes that way before he turns upfield (steps). */
const LOOK = 54, GO = 30;

/**
 * THE SWITCH. true: the lane is an honest guess, what a runner sees at a glance (`glance`). false: as it was, the best of seven copies of the down played almost a second ahead, with
 * everything the defense was still going to do in it. That light was never wrong: a back who followed it ran for 2,125 yards a season on average (the record is 2,105).
 * Only in a game that is marked for it (`PlayOptions.guess`): one begun since, in the new look, and practice. A game begun before, and a match between two people, keep the old light.
 */
export const LANE = { honest: true };
/**
 * THE SWITCH for the last man. true: on a career player's own runs the deepest safety stays over the top: he keeps his distance and meets him, and only then goes for him. false: as it
 * was, both safeties came down into the crowd, and 12 yards on there was nobody left in front of him (nearly every second run of 20 yards went all the way).
 */
export const DEEP = { honest: false };
/** So far in front of him (yards) until he is this near, and up to this far past the line. */
export const LAST = { cushion: 7, meets: 3, until: 22 };

/** The glance: how far on he sees (seconds), how close a free man and a blocked one can reach (yards), and what a yard of room is worth to him in yards. */
export const GLANCE = { secs: 0.45, free: 1.1, held: 0.8, room: 1.5, roomy: 3, cuts: 26 } as const;
/** Once he has seen a lane he stays with it this long (seconds), unless somebody stands in it now, `shut` seconds on at most: a light that swings all the time tells nobody anything. */
export const STEADY = { secs: 0.6, shut: 0.1 };

interface Body { x: number; y: number; vx: number; vy: number; blk?: unknown; stun: number; side: string }
/**
 * What he would gain that way (yards) if everybody just kept doing what he does now: the free ones run on as they run, the blocked ones stay where they are held. Nobody turns, nobody
 * gets off his block, nobody has seen him yet. So it can be wrong, and the farther it is the more. Pure, no dice.
 */
export function glance(me: Body & { top: number }, all: readonly Body[], a: number, secs: number = GLANCE.secs): { gain: number; path: [number, number][]; closed: boolean } {
  const dt = 0.05, [ux, uy] = [Math.sin(a), Math.cos(a)], path: [number, number][] = [[me.x, me.y]];
  let { x, y, vx, vy } = me, room: number = GLANCE.roomy;
  for (let t = dt; t <= secs + 1e-6; t += dt) {
    const [dx, dy] = [ux * me.top - vx, uy * me.top - vy], m = Math.hypot(dx, dy), k = m > GLANCE.cuts * dt ? (GLANCE.cuts * dt) / m : 1;
    vx += dx * k;
    vy += dy * k;
    x += vx * dt;
    y += vy * dt;
    let near = 99;
    for (const e of all) {
      if (e.side !== "d" || e.stun > 0) continue;
      const on = e.blk ? 0 : t;
      near = Math.min(near, Math.hypot(e.x + e.vx * on - x, e.y + e.vy * on - y) - (e.blk ? GLANCE.held : GLANCE.free));
    }
    if (Math.round(t / dt) % 3 === 0) path.push([x, y]);
    if (near <= 0) return { gain: y - me.y - 1.5, path, closed: t <= STEADY.shut + 1e-6 };
    room = Math.min(room, near);
  }
  return { gain: y - me.y + room * GLANCE.room, path, closed: false };
}

export class LaneFinder {
  lane: Lane | null = null;
  private k = 0;
  private top = -Infinity;
  private best: Lane | null = null;
  /** The lane he has, as it is on this look (nothing: it has closed), and since when he has it. */
  private mine: Lane | null = null;
  private since = -9;
  /** One direction tried; every seventh step he makes up his mind. */
  look(sim: PlaySim, id: string, width: number, /** A longer look than anybody's (takes/). */ secs?: number) {
    const a = WAYS[this.k]!;
    const honest = LANE.honest && !!sim.o.guess;
    if (honest) {
      const him = sim.byId.get(id)!, g = glance(him, sim.ents, a, secs);
      if (this.lane?.a === a) this.mine = g.closed ? null : { a, path: g.path };
      return this.weigh(a, g.gain, g.path, him.x, width, sim.t, true);
    }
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
    this.weigh(a, c.result ? c.result.yards - 1.5 : me.y + me.vy * 0.25, path, me.x, width);
  }
  private weigh(a: number, gets: number, path: [number, number][], x: number, width: number, t = 9, honest = false) {
    // (He doesn't change his mind for half a yard, and the sideline is no lane.)
    const gain = gets + (this.lane?.a === a ? 0.6 : 0) - (Math.min(x, width - x) < 2 ? 1 : 0);
    if (gain > this.top) [this.top, this.best] = [gain, { a, path }];
    if (++this.k < WAYS.length) return;
    const next = honest && this.mine && this.best?.a !== this.mine.a && t - this.since < STEADY.secs ? this.mine : this.best;
    if (next?.a !== this.lane?.a) this.since = t;
    [this.lane, this.mine, this.k, this.top, this.best] = [next, null, 0, -Infinity, null];
  }
}
