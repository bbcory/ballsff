/**
 * ONE ON ONE, he covers (BB Players/FEEL.md): the person is the corner, the receiver is the computer's. Three moments in every ball, one thumb and one button:
 *
 *  THE READ. The receiver comes at him, plants, and breaks one of four ways: out, in, back to the passer, or on past him. Sometimes he jabs the wrong way first. The ball is thrown a
 *  moment later and is quick, so whoever went the wrong way is late, and whoever is right on him as it is thrown (`on`) can take it away from him and not only knock it down.
 *  THE BALL. JUMP as it gets there: a hand on it. Always a ball that has to be gone up for, so that it is one press and nothing to choose.
 *  THE RUN. His own: back to the end zone he has been looking at, with the receiver after him, by the same duel as after a catch (air-practice.ts RUNS). The receiver's: he makes for the
 *  other end and has to be brought down, by getting to him or with DIVE.
 *
 * The Lot has an end zone only at its far end. So it is all turned round: the passer stands in front of that end zone and they come down the field (`way` -1); the camera never has to turn.
 */
import type { Rng } from "@/lib/games/rng";
import { LEAP, throwBall, topOf, type Man } from "./air";
import { AirPractice, ONE, TALL, YOU } from "./air-practice";
import { FIELD_W, type Play } from "./design";
import type { Feel } from "./feel";
import type { Ent, PlayOptions } from "./sim";

export type Break = "out" | "in" | "back" | "go";
export const BREAKS: readonly Break[] = ["out", "in", "back", "go"];
export const COVERS = {
  /** Yards from the near end where the receiver lines up; how far off him the person does; how far behind him the passer stands. */
  starts: 39, off: 6.5, passer: 6.5,
  /** Seconds he comes at him before he breaks (at least, and so much more at most). */
  stem: [0.8, 0.45],
  /** He plants for so long: that is seen. A jab the wrong way before it takes so long, and is so likely against the level 0 and 1. */
  plants: 0.13, jab: 0.22, jabs: [0.1, 0.55],
  /** Out of the break he runs at so much of his speed (level 0 and 1): a hard turn costs him some, and that is what the person closes in on. */
  runs: [0.58, 0.76],
  /** The ball is thrown so long after the break (level 0 and 1). */
  throws: [0.48, 0.32],
  /** Back to the passer: he has to come round first. */
  late: 0.3,
  /** Seconds it is in the air. The long one goes over him. */
  air: { out: 1.02, in: 1, back: 1.05, go: 1.75 },
  /** How high it is meant to be met, in shares of his height: over his head, never at his chest. */
  high: 1.06,
  /** Right on him: this near as it is thrown (yards). Then he can hold on to it: so long before and after the best moment (seconds), and that deep in his hands. And he is the
   *  stronger one at the ball: his hands get to it from so many times as far, and he wins it by so much when both have one on it. */
  on: { near: 4.4, holds: 0.085, deep: -0.2, hands: 1.7, fights: 0.8 },
  /** Brings him down: this near on his feet, this near in a dive, and not in the first moment after the catch. */
  tackle: { near: 1.15, dive: 1.9, after: 0.15 },
  /** The receiver with the ball cuts when he is this near and coming at him; not again for so long. */
  /** An interception: the receiver was going the other way, so long it takes him to come round (seconds). */
  round: 0.5,
  /** A perfect one, a hand on it or an interception, right on him: the ball there so long before the top of his jump, give or take (seconds). */
  perfect: { at: -0.045, near: 0.03 },
  /** The instant legs (feel C) come round quicker: there the receiver is so much quicker out of his break too, and the ball so much sooner. */
  instant: { runs: 0.1, throws: -0.08 },
  dodge: { near: 3.2, rests: [1.7, 0.9], lasts: 0.28 },
} as const;
const mix = ([a, b]: readonly [number, number], k: number) => a + (b - a) * k;

export class CoverOne extends AirPractice {
  readonly breaks: Break;
  /** He jabs the wrong way first. */
  readonly jabs: boolean;
  /** To which side he breaks: 1 to the right of the field, -1 to the left. */
  private readonly breaksTo: 1 | -1;
  protected readonly breakAt: number;
  /** The moment the ball leaves. (cover-qb.ts: there the quarterback looks first, and this is only the earliest.) */
  protected throwT: number;
  /** As the ball was thrown he was right on him: he has read it. Null: not thrown yet. */
  on: boolean | null = null;
  private dodged = -9;
  private dodgeTo = 0;

  constructor(o: Omit<PlayOptions, "play" | "look"> & { play: Play }, breaks: Break, side: -1 | 1, level: number, room: { left: number; right: number; far: number }) {
    super(o, "corner", breaks === "go" ? "deep" : "short", side, level, room);
    const rng = this.o.rng!, me = this.me, wr = this.wr, W = (this.way = -1), y = COVERS.starts;
    this.breaks = breaks;
    // (In front of the end zone, coming down the field.)
    this.heading = this.from = this.to = Math.PI;
    const [first, spare] = this.throwers as [Ent, Ent];
    (this as unknown as { qb: Ent }).qb = spare;
    const put = (e: Ent, x: number, y: number, dir: number) => Object.assign(e, { x, y, sx: x, sy: y, dir, vx: 0, vy: 0, pose: "set" });
    put(spare, this.mid, y - W * COVERS.passer, Math.PI);
    put(first, side > 0 ? room.left + 1.5 : room.right - 1.5, room.far - 3, Math.PI);
    const x = this.mid + side * 6;
    for (const [m, mx, my, dir] of [[wr, x, y, Math.PI], [me, x - side * 0.5, y + W * COVERS.off, 0]] as const) Object.assign(m, { x: mx, y: my, dir, vx: 0, vy: 0 }), put(this.byId.get(m.id)!, mx, my, dir);
    this.jabs = rng.next() < mix(COVERS.jabs, level);
    this.breakAt = COVERS.stem[0] + rng.next() * COVERS.stem[1];
    this.breaksTo = ((breaks === "in" ? -side : side) * (breaks === "back" || breaks === "go" ? (rng.next() < 0.5 ? 1 : -1) : 1)) as 1 | -1;
    this.throwT = this.breakAt + (this.jabs ? COVERS.jab : 0) + (breaks === "go" ? 0.08 : COVERS.plants) + mix(COVERS.throws, level) + (breaks === "back" ? COVERS.late : 0);
    this.throwAt0 = Infinity;
    // (Until he has read it he only gets a hand on it.)
    Object.assign(me, { slaps: { ...YOU.slaps, holds: -1 } });
  }
  /** Right on him just now: what the ring at his feet shows until the ball is thrown, and what counts as it is. */
  get close(): boolean {
    if (this.on !== null) return this.on;
    const m = this.wr, c = this.me, v = Math.hypot(c.vx, c.vy), u = Math.hypot(m.vx, m.vy);
    return Math.hypot(c.x - m.x, c.y - m.y) <= COVERS.on.near && (this.breaks === "back" || v < 1 || u < 1 || (c.vx * m.vx + c.vy * m.vy) / (v * u) > -0.4);
  }
  protected override get hasIt(): Man {
    return this.end?.kind === "picked" || this.free.held === this.me.id ? this.me : this.wr;
  }
  protected override get afterHim(): Man {
    return this.hasIt === this.me ? this.wr : this.me;
  }
  override get goesFor(): 1 | -1 {
    return this.hasIt === this.me ? (-this.way as 1 | -1) : this.way;
  }
  protected override runsWith(by: Man) {
    if (this.feel === "A") return false;
    // (The receiver was on his way to the ball, not to him.)
    if (by === this.me) this.lost = { until: this.t + COVERS.round, n: 0, way: [0, this.way], turned: false, stood: true };
    return true;
  }
  /** His press, by the ball: also for a hand on it, which is what he is there for. */
  protected override howTimed() {
    const was = super.howTimed(), m = this.me, w = this.free, his = w.held === m.id || w.events.slice(this.n0).some((e) => e === `hands:${m.id}:swat`);
    const off = this.jumped?.kind === "jump" ? w.t - this.jumped.at - LEAP.jump.peak : null, perfect = his && !!this.on && off !== null && Math.abs(off - COVERS.perfect.at) <= COVERS.perfect.near;
    return { ...was, perfect, ...(perfect ? { timed: "perfect" as const } : {}), over: false };
  }
  /** The passer stays where he is, and gets out of the way of whoever comes back with it. */
  protected override others(dt: number) {
    const e = this.qb, m = this.hasIt, runs = !!this.carry && m === this.me && !this.carry.over;
    const vx = runs ? (e.x >= m.x ? 5 : -5) : 0;
    [e.vx, e.vy] = [vx, 0];
    e.x = Math.max(this.room.left + 1, Math.min(this.room.right - 1, e.x + vx * dt));
    if (this.gone >= 0 && this.t - this.gone > 0.55) e.pose = runs ? "run" : "set";
    if (runs) e.dir = vx > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  /** The receiver, before the ball, under it, and after it. */
  protected override runs(m: Man) {
    const W = this.way, c = this.me;
    if (this.end) {
      m.yields = !this.carry;
      if (!this.carry) return void (m.stick = [0, W * 0.2]);
      if (this.carry.over) return void (m.stick = [0, 0]);
      return void (m.stick = this.hasIt === m ? this.homes(m) : this.hunts(m));
    }
    if (this.gone >= 0 && this.t - this.gone > 0.12) {
      this.plays(m, 0);
      const q = this.breaks === "go" ? this.effort : mix(COVERS.runs, this.level) + 0.04 + (this.feel === "C" ? COVERS.instant.runs : 0);
      return void (m.leap || (m.stick = [m.stick[0] * q, m.stick[1] * q]));
    }
    void c;
    const t = this.t - this.breakAt, jab = this.jabs ? COVERS.jab : 0, plant = this.breaks === "go" ? 0.08 : COVERS.plants, k = this.effort, q = mix(COVERS.runs, this.level) + (this.feel === "C" ? COVERS.instant.runs : 0);
    if (t < 0) m.stick = [0, W * k];
    // (The jab is flatter and shorter than the real one, and he doesn't sink for it: that is how it can be told.)
    else if (t < jab) m.stick = [-this.breaksTo * 0.75 * k, W * 0.6 * k];
    else if (t < jab + plant) m.stick = this.breaks === "go" ? [this.breaksTo * 0.5 * k, W * 0.8 * k] : [0, W * 0.12];
    else m.stick = this.breaks === "go" ? [this.breaksTo * 0.12 * k, W * k] : this.breaks === "back" ? [this.breaksTo * 0.4 * q, -W * 0.7 * q] : [this.breaksTo * q, W * 0.12 * q];
    if (this.gone < 0 && this.t >= this.throwT + (this.feel === "C" ? COVERS.instant.throws : 0)) this.toss();
  }
  protected override toss() {
    const w = this.free, m = this.wr, c = this.me, k = this.breaks, air = COVERS.air[k], top = m.top * (this.feel === "C" ? 1.1 : 1), W = this.way;
    // Where he will be, running on as he is: that is what the passer has seen in him.
    const [sx, sy] = m.stick, go = k === "back" ? air * 0.6 : air * 0.94, x = m.x + sx * top * go, y = m.y + sy * top * go;
    const to = {
      x: Math.max(this.room.left + 2, Math.min(this.room.right - 2, x)),
      y: Math.max(w.near + 2.5, Math.min(this.room.far - 2, y)),
      z: k === "go" ? m.tall * topOf(m) + m.tall * 1.05 : m.tall * COVERS.high,
    };
    this.gone = this.t;
    const near = Math.hypot(c.x - m.x, c.y - m.y);
    this.on = this.close;
    if (this.on) Object.assign(c, { slaps: { ...YOU.slaps, holds: COVERS.on.holds, deep: COVERS.on.deep }, hands: c.hands * COVERS.on.hands, fights: COVERS.on.fights });
    w.events.push(`read:${c.id}:${this.on ? "on" : near > 5 ? "lost" : "near"}`);
    throwBall(w, { x: this.qb.x - 0.3, y: this.qb.y + 0.4 * W, z: TALL * 0.95 }, to, air);
    w.ball!.needs = "jump";
    this.qb.pose = "throw";
    this.events.push("throw:touch");
  }
  /** The receiver with the ball: for the end, and round the man who comes at him. */
  private homes(m: Man): [number, number] {
    const c = this.me, W = this.way, D = COVERS.dodge, dx = c.x - m.x, dy = (c.y - m.y) * W, far = Math.hypot(dx, dy);
    if (far < D.near && dy > -0.8 && this.t - this.dodged > mix(D.rests, this.level)) {
      const room = [m.x - this.room.left, this.room.right - m.x];
      this.dodged = this.t;
      this.dodgeTo = room[0]! < 5 ? 1 : room[1]! < 5 ? -1 : dx > 0 ? -1 : 1;
    }
    if (this.t - this.dodged < D.lasts) return [this.dodgeTo * 0.95, W * 0.3];
    // (Along the line he keeps a yard or two from it.)
    const edge = m.x < this.room.left + 3 ? 0.4 : m.x > this.room.right - 3 ? -0.4 : 0;
    return [edge, W];
  }
  protected override runsOn() {
    const c = this.carry, m = this.wr, w = this.free, d = this.me;
    if (this.hasIt === d) return super.runsOn();
    if (!c || c.over) return;
    c.yards = (m.y - c.y) * this.way;
    const ends = (how: "tackled" | "out" | "touchdown" | "down") => ((c.over = how), (c.overAt = this.t), void w.events.push(`ran:${m.id}:${how}`));
    if ((m.y - this.goal) * this.way >= 0) return w.events.push(`td:${m.id}`), ends("touchdown");
    if (m.down > 0) return ends("down");
    if (m.x <= w.left + 0.41 || m.x >= w.right - 0.41) return ends("out");
    if (m.leap || this.t - c.at < COVERS.tackle.after) return;
    const far = Math.hypot(d.x - m.x, d.y - m.y);
    if ((!d.leap && d.down <= 0 && far < COVERS.tackle.near) || (d.leap?.kind === "dive" && far < COVERS.tackle.dive)) w.events.push(`tackle:${m.id}:${d.id}`), ends("tackled");
  }
}

/** One ball of it, lined up: the only place that makes one. (The Lot's field has to be on: `setParkField("lot")`.) */
export function coverOne(o: { off: PlayOptions["off"]; def: PlayOptions["def"]; play: Play; rng: Rng }, breaks: Break, side: -1 | 1, level: number, feel: Feel): CoverOne {
  const s = new CoverOne({ ...o, los: ONE.los }, breaks, side, level, { left: 0, right: FIELD_W, far: ONE.far });
  s.feel = feel;
  // (The feel sets how far his hands reach; until he has read it he only knocks it away.)
  Object.assign(s.me, { slaps: { ...YOU.slaps, holds: -1 } });
  return s;
}
