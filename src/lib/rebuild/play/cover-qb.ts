/**
 * ONE ON ONE, he covers, against a quarterback who looks first (Cory, Dec 26, 2026: defense, "make it a skill thing"). In cover-one.ts the ball leaves at its moment whatever the
 * corner has done. Here the passer sees him, as a person would, a moment late:
 *
 *  OPEN at that moment: the ball comes as it always did. Nothing is different for whoever was beaten by the break.
 *  COVERED: he holds it, and the receiver runs on. Now the corner has to stay with him. The moment his man gets away from him, the ball is in the air.
 *  STILL COVERED when his patience is over: with a little room he puts it up anyway, on a man the corner is right on (that is the one to take away); with none he throws it
 *  out of the field, and that ball is the corner's.
 *
 * Nothing in it knows what the thumb does: he reads where the two men are, and nothing else. The receiver, the ball and the run after it are cover-one.ts's, unchanged.
 */
import type { Rng } from "@/lib/games/rng";
import { type Man, throwBall } from "./air";
import { ONE, TALL, YOU } from "./air-practice";
import { type Break, CoverOne, COVERS } from "./cover-one";
import { FIELD_W, type Play } from "./design";
import type { Feel } from "./feel";
import type { PlayOptions } from "./sim";

export const READS = {
  /** He sees what was so long ago, and a man has to have been open for so long (seconds): never just as his corner blinked. */
  sees: 0.15, holds: 0.2,
  /** Open: so many yards between the receiver and the corner, as they will be in a moment. */
  open: 2.7,
  /** He holds it so long past the moment at most. Then: up for a man with at least `last` yards, away with less. */
  waits: 1.5, last: 1.3,
  /** Held, the receiver doesn't run into the passer or out of the field: this near to either he works back the other way. */
  turns: 3.5,
  /** WHERE HE IS COUNTS. So near the man as the ball leaves he is right on him, so far he has lost him (yards); and his hand gets to the ball from so many times as far, and his press is good so
   *  many times as long, right on him and lost. */
  on: 2.8, lost: 6, hands: [1.6, 0.3], wide: [1.25, 0.6], fights: [0.4, -0.3],
} as const;

export class CoverQb extends CoverOne {
  /** What the quarterback is doing with it. "holds": he has seen his man covered, and waits. */
  reads: "looks" | "holds" | "threw" | "away" = "looks";
  /** Seconds he held it past its moment. */
  held = 0;
  /** It went out of the field: nobody to throw to. */
  thrownAway = false;
  private readonly moment: number;
  private film: number[] = [];

  constructor(o: Omit<PlayOptions, "play" | "look"> & { play: Play }, breaks: Break, side: -1 | 1, level: number, room: { left: number; right: number; far: number }) {
    super(o, breaks, side, level, room);
    this.moment = this.throwT;
    this.throwT = Infinity;
  }
  /** How open his man is, as it will be in a moment: yards from the corner; less if that one is where he is running to. (two-on-two.ts measures its receivers the same way.) */
  get openBy(): number {
    const m = this.wr, c = this.me, s = 0.35, dx = c.x + c.vx * s - m.x - m.vx * s, dy = c.y + c.vy * s - m.y - m.vy * s, now = Math.hypot(c.x - m.x, c.y - m.y), v = Math.hypot(m.vx, m.vy);
    const ahead = v > 2 ? ((c.x - m.x) * m.vx + (c.y - m.y) * m.vy) / v : 0;
    return Math.min(now + 0.6, now * 0.4 + Math.hypot(dx, dy) * 0.6) - Math.max(0, Math.min(1.2, ahead * 0.5));
  }
  /** The ball leaves: how near he is to his man just now is what his hand is worth when it comes down. */
  protected override toss() {
    super.toss();
    const c = this.me, m = this.wr, k = Math.max(0, Math.min(1, (Math.hypot(c.x - m.x, c.y - m.y) - READS.on) / (READS.lost - READS.on))), at = ([a, b]: readonly [number, number]) => a + (b - a) * k, s = c.slaps!;
    Object.assign(c, { hands: c.hands * at(READS.hands), fights: (c.fights ?? 0) + at(READS.fights), slaps: { ...s, wide: s.wide * at(READS.wide), ...(k > 0.5 ? { holds: -1 } : {}) } });
  }
  protected override others(dt: number) {
    super.others(dt);
    if (this.gone >= 0 || this.end) return;
    this.film.push(this.openBy);
    const due = this.moment + (this.feel === "C" ? COVERS.instant.throws : 0);
    if (this.t < due) return;
    const till = Math.max(1, this.film.length - Math.round(READS.sees * 60)), saw = Math.min(...this.film.slice(Math.max(0, till - Math.round(READS.holds * 60)), till));
    this.held = this.t - due;
    if (saw > READS.open) return void ((this.reads = "threw"), this.toss());
    if (this.reads === "looks") (this.reads = "holds"), this.free.events.push(`holds:${this.qb.id}`);
    if (this.held < READS.waits) return;
    if (saw > READS.last) return void ((this.reads = "threw"), this.toss());
    this.away();
  }
  /** Held, he runs on as he broke; but not into the passer, and not out of the field. */
  protected override runs(m: Man) {
    super.runs(m);
    return void this.worksBack(m);
  }
  private worksBack(m: Man) {
    if (this.gone >= 0 || this.end || this.reads !== "holds") return;
    const [sx, sy] = m.stick, k = Math.hypot(sx, sy), W = this.way, e = this.qb;
    const wall = sx < 0 ? m.x - this.room.left : this.room.right - m.x, back = this.breaks === "back" && Math.hypot(m.x - e.x, m.y - e.y) < READS.turns + 2;
    if (back) m.stick = [(m.x < e.x ? -1 : 1) * k, 0];
    else if (wall < READS.turns && Math.abs(sx) > 0.3) m.stick = [0, W * k];
  }
  /** Nobody to throw to: out of the field on his man's side. The corner has it as one he had read. */
  private away() {
    const w = this.free, m = this.wr, c = this.me, W = this.way, e = this.qb;
    this.reads = "away";
    this.thrownAway = true;
    this.gone = this.t;
    this.on = true;
    w.events.push(`read:${c.id}:on`, `away:${e.id}`);
    throwBall(w, { x: e.x - 0.3, y: e.y + 0.4 * W, z: TALL * 0.95 }, { x: m.x > this.mid ? this.room.right + 4 : this.room.left - 4, y: Math.max(w.near + 2.5, Math.min(this.room.far - 2, m.y + 4 * W)), z: 0.2 }, 1.5);
    e.pose = "throw";
    this.events.push("throw:touch");
  }
}

/** One ball of it, lined up, as cover-one.ts's `coverOne` does it. */
export function coverQb(o: { off: PlayOptions["off"]; def: PlayOptions["def"]; play: Play; rng: Rng }, breaks: Break, side: -1 | 1, level: number, feel: Feel): CoverQb {
  const s = new CoverQb({ ...o, los: ONE.los }, breaks, side, level, { left: 0, right: FIELD_W, far: ONE.far });
  s.feel = feel;
  Object.assign(s.me, { slaps: { ...YOU.slaps, holds: -1 } });
  return s;
}
