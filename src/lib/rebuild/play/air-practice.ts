/**
 * One ball after another, thrown to one man (free football, slice A): alone, with a corner who goes up too, or he is the corner. The rules are air.ts; this is who
 * stands where, who throws what, and the computer's man. It is a PlaySim with three men in it, so that the field, the men and the passer's throw are the real ones.
 */
import type { Rng } from "@/lib/games/rng";
import { ballIn, fallsTo, leap, newAir, newMan, stepAir, throwBall, type Air, type LeapKind, type Man } from "./air";
import { parkField } from "@/lib/park/field";
import { FIELD_W, type Play } from "./design";
import { PlaySim, type Ent, type PlayOptions } from "./sim";

export type AirMode = "alone" | "covered" | "corner";
export type Throw = "deep" | "fade" | "shoulder" | "short" | "low" | "chest" | "over" | "wide";
/**
 * Seconds in the air; how much of his own running he is led by; how high it is meant to be met, in shares of his height; yards to the side (to the sideline).
 * `past`: placed by how far HE can get: this many yards past where he is at a full run, `turn` radians to the outside. Only a dive gets there.
 */
export const THROWS: Record<Throw, { air: number; lead: number; high: number; out: number; name: string; past?: number; turn?: number }> = {
  deep: { air: 2.5, lead: 1, high: 1.35, out: 0, name: "Deep" },
  fade: { air: 2.2, lead: 0.92, high: 1.5, out: 1.6, name: "Fade" },
  shoulder: { air: 2.65, lead: 1.05, high: 1.05, out: 0.4, name: "Over the shoulder" },
  short: { air: 1.55, lead: 0.5, high: 1.3, out: 0, name: "Short" },
  low: { air: 1.3, lead: 1.12, high: 0.22, out: 0.6, name: "Low" },
  chest: { air: 1.05, lead: 0.96, high: 0.68, out: 0, name: "On his numbers" },
  over: { air: 2.3, lead: 1, high: 0.42, out: 0, name: "Overthrown", past: 3.8 },
  wide: { air: 2, lead: 1, high: 0.42, out: 0, name: "Far to the side", past: 3.8, turn: 0.45 },
};
export const ORDER: readonly Throw[] = ["chest", "deep", "over", "fade", "short", "wide", "shoulder", "low", "deep", "over", "fade", "wide"];
/** With a man on him the passer only throws what can be fought for. */
export const FOUGHT: readonly Throw[] = ["short", "deep", "fade", "over", "short", "shoulder", "deep", "wide", "fade"];
export const orderOf = (m: AirMode) => (m === "alone" ? ORDER : FOUGHT);
/** The ground he has, in the down's own yards. */
export interface Room {
  left: number;
  right: number;
  far: number;
}
export interface AirEnd {
  kind: "caught" | "saved" | "picked" | "knocked" | "dropped" | "missed";
  /** The ball had been off somebody's hands first. */
  bobbled: boolean;
}

/** Where the balls are thrown from: the 25 in a stadium. A Park field is a piece of the yards (field.ts), so from inside of it. */
export const practiceLos = () => ((f) => (f ? f.from + 12 : 25))(parkField());

const A = (e: Ent, k: string, d = 70) => (e.p.a as Partial<Record<string, number>>)[k] ?? d;
/** How tall a man is as he is drawn (stage3d.ts), in yards. */
export const TALL = 3;
const manOf = (e: Ent): Man =>
  newMan({
    id: e.id, side: e.side, tall: TALL * Math.max(0.94, Math.min(1.07, (e.p.ht || 73) / 73)), x: e.x, y: e.y, dir: e.side === "o" ? 0 : Math.PI,
    spd: A(e, "spd", 85), acc: A(e, "acc", 85), agi: A(e, "agi", 80),
    // (Spring has no number of its own: legs and reach for a ball in a crowd.)
    spring: A(e, "acc", 85) * 0.5 + (e.side === "o" ? A(e, "cit", 75) : A(e, "bsk", 72)) * 0.5,
    hands: e.side === "o" ? A(e, "cth", 75) : A(e, "bsk", 68), hold: e.side === "o" ? A(e, "cit", 75) : 70,
  });

export class AirPractice extends PlaySim {
  override free: Air;
  readonly mode: AirMode;
  readonly kind: Throw;
  /** The person's man, and the other one. */
  readonly me: Man;
  readonly wr: Man;
  readonly cb: Man | null;
  end: AirEnd | null = null;
  readonly room: Room;
  /** The picture starts anew with this ball (false: he simply runs on). */
  anew = true;
  /** When it ended. */
  endAt = -1;
  private bobbled = false;
  private gone = -1;
  private route: { at: number; way: number }[] = [];
  private went = false;
  private err: number;
  private react: number;
  private past: { t: number; x: number; y: number; vx: number; vy: number }[] = [];

  constructor(o: Omit<PlayOptions, "play" | "look"> & { play: Play }, mode: AirMode, kind: Throw, side: -1 | 1, /** 0 to 1: how good the computer's man is at it. */ readonly level = 0.5, room?: Room | undefined) {
    super({ ...o, look: "man", arcade: { o: 0, d: 0 } });
    const self = this as unknown as { ents: Ent[]; skill: Ent[]; targets: Ent[]; };
    const wr = this.ents.find((e) => e.role === "WR1")!, cb = this.ents.find((e) => e.role === "CB1")!, qb = this.qb;
    // (To the back of the end zone, unless he has been given less.)
    this.room = room ?? { left: 0, right: FIELD_W, far: 110 - o.los };
    const mid = (this.room.left + this.room.right) / 2, x = mid + side * Math.min(15.5, (this.room.right - this.room.left) / 2 - 5);
    Object.assign(qb, { x: FIELD_W / 2, y: -6, sx: FIELD_W / 2, sy: -6 });
    Object.assign(wr, { x, y: 0, sx: x, sy: 0 });
    Object.assign(cb, { x: x - side * 0.6, y: 5.5, sx: x, sy: 5.5, man: wr.id });
    const three = mode === "alone" ? [qb, wr] : [qb, wr, cb];
    self.ents = three;
    [self.targets, self.skill] = [[wr], [wr]];
    this.byId = new Map(three.map((e) => [e.id, e]));
    [this.mode, this.kind] = [mode, kind];
    this.wr = manOf(wr);
    this.cb = mode === "alone" ? null : manOf(cb);
    this.me = mode === "corner" ? this.cb! : this.wr;
    if (this.cb && mode === "covered") this.cb.plain = true;
    this.free = newAir(this.cb ? [this.wr, this.cb] : [this.wr], this.room);
    const rng: Rng = o.rng;
    this.err = rng.normal() * (0.2 - level * 0.13) + (rng.next() < 0.3 * (1 - level) ? 0.14 : 0);
    this.react = 0.45 - level * 0.2;
    // The computer's receiver: up the field, then a change of mind or two.
    const turn = () => (rng.next() < 0.5 ? -1 : 1) * (0.35 + rng.next() * 0.7);
    this.route = [{ at: 0, way: 0 }, { at: 0.6 + rng.next() * 0.35, way: turn() }, { at: 1.15 + rng.next() * 0.3, way: kind === "short" ? Math.PI * 0.8 : turn() * 0.5 }];
    this.throwAt0 = (mode === "alone" ? 0.8 : 1.05) + rng.next() * 0.2;
    this.o.rng = rng;
  }
  private throwAt0: number;
  /** A Park field begins at its near goal line: no farther back than that. */
  private back = ((f) => (f ? f.from + 2 - this.o.los : -30))(parkField());

  /** One ball after another in one run: he starts where that man is, at this depth, still going as he was; the passer is behind him, the corner beside him. */
  stands(was: Man, y: number) {
    const m = this.wr, [dx, dy] = [was.x - m.x, y - m.y];
    this.anew = y !== was.y;
    Object.assign(m, { x: was.x, y, vx: was.vx, vy: was.vy, dir: was.dir, down: was.down, slow: was.slow });
    if (this.cb) Object.assign(this.cb, { x: Math.max(this.room.left + 1, Math.min(this.room.right - 1, this.cb.x + dx)), y: this.cb.y + dy, vx: was.vx * 0.7, vy: Math.max(0, was.vy) * 0.85 });
    Object.assign(this.qb, { y: this.qb.y + dy, sy: this.qb.y + dy });
    for (const x of this.free.men) Object.assign(this.byId.get(x.id)!, { x: x.x, y: x.y, sx: x.x, sy: x.y });
  }
  /** The thumb: any way, any time. (dx right, dy up the field, length 0 to 1.) */
  run(dx: number, dy: number) {
    this.me.stick = [dx, dy];
  }
  press(kind: LeapKind): boolean {
    return this.phase === "live" && leap(this.free, this.me, kind);
  }
  override snap() {
    if (this.phase === "pre") (this.phase = "live"), this.events.push("snap");
  }
  override step(dt = 1 / 60) {
    if (this.phase === "pre") return;
    const w = this.free, n0 = w.events.length;
    this.t += dt;
    this.tick++;
    // The thrower.
    if (this.gone < 0 && this.t >= this.throwAt0) this.toss();
    if (this.mode === "corner") this.runs(this.wr);
    if (this.cb && this.mode === "covered") this.covers(this.cb);
    stepAir(w, dt);
    for (const m of w.men) if (m.y < this.back) [m.y, m.vy] = [this.back, 0];
    for (const e of w.events.slice(n0)) {
      if (/:(bobble|off)$/.test(e)) this.bobbled = true;
      this.events.push(`air:${e}`);
    }
    for (const m of w.men) {
      const e = this.byId.get(m.id)!;
      Object.assign(e, { x: m.x, y: m.y, vx: m.vx, vy: m.vy, dir: m.dir, pose: m.down > 0 ? "down" : Math.hypot(m.vx, m.vy) > 0.8 ? "run" : "set" });
    }
    const b = w.ball;
    if (b) Object.assign(this.ball, { x: b.x, y: b.y, z: b.z, held: w.held });
    if (!this.end && (w.held || w.dead)) {
      const by = w.held ? w.men.find((m) => m.id === w.held)! : null;
      const swat = w.events.some((e) => e.endsWith(":swat"));
      this.end = { kind: by ? (by.side === "d" ? "picked" : this.bobbled ? "saved" : "caught") : swat ? "knocked" : this.bobbled ? "dropped" : "missed", bobbled: this.bobbled };
      this.endAt = this.t;
    }
  }
  private toss() {
    const w = this.free, m = this.wr, k = THROWS[this.kind], v = Math.hypot(m.vx, m.vy);
    // He leads him where he is running; a man who has stopped gets it a little up the field of him.
    const [vx, vy] = v > 2.5 ? [m.vx, m.vy] : [m.vx, m.top * 0.45], out = m.x < (this.room.left + this.room.right) / 2 ? -1 : 1;
    // (To the outside while there is ground there, else to the inside.)
    const room = out > 0 ? this.room.right - 2.2 - m.x : m.x - this.room.left - 2.2, deep = m.top * k.air * Math.sin(k.turn ?? 0);
    const way = Math.atan2(vx, vy) + (room > deep + 1 ? out : -out) * (k.turn ?? 0), far = m.top * k.air * 0.97 - ((m.top - Math.min(m.top, v)) ** 2 / m.accel) * 0.5 + (k.past ?? 0);
    const to = {
      x: Math.max(this.room.left + 2.2, Math.min(this.room.right - 2.2, k.past ? m.x + Math.sin(way) * far : m.x + vx * k.air * k.lead + out * k.out)),
      y: Math.min(this.room.far - 1.5, k.past ? m.y + Math.cos(way) * far : m.y + vy * k.air * k.lead),
      z: m.tall * k.high,
    };
    this.gone = this.t;
    throwBall(w, { x: this.qb.x + 0.3, y: this.qb.y + 0.4, z: TALL * 0.95 }, to, k.air);
    [this.qb.pose, this.qb.dir] = ["throw", Math.atan2(to.x - this.qb.x, to.y - this.qb.y)];
    this.events.push("throw:touch");
  }
  /** How hard the computer's receiver runs, and how late he looks for the ball: a beginner's one takes it a little easier. */
  private get effort() {
    return 0.84 + 0.16 * this.level;
  }
  private get effortless() {
    return 0.25 * (1 - this.level);
  }
  /** Gets under it and goes up for it. */
  private plays(m: Man, off: number) {
    const w = this.free, b = w.ball!, high = m.tall * 1.3, s = Math.max(0.02, fallsTo(b, Math.min(high, Math.max(0.6, b.aim.z))) ?? 0.02);
    const [tx, ty] = b.loose ? [b.x + b.vx * s, b.y + b.vy * s] : [b.aim.x, b.aim.y], left = b.loose ? s : b.aim.t - w.t;
    // A stride short of it: he comes into it.
    const dx = tx - m.x, dy = ty - m.y - off, d = Math.hypot(dx, dy), need = d / Math.max(0.12, left);
    m.stick = d < 0.15 ? [0, 0] : [(dx / d) * Math.min(1, need / m.top + 0.04), (dy / d) * Math.min(1, need / m.top + 0.04)];
    if (m.leap || m.down > 0) return;
    const low = b.aim.z < m.tall * 0.32;
    // One he can't run to: he lays out for it.
    const away = Math.hypot(b.aim.x - m.x, b.aim.y - m.y) - Math.hypot(m.vx, m.vy) * left;
    if (!b.loose && b.aim.z < m.tall * 0.86 && left < 0.5 + this.err * 0.5 && away > 0.9) return void (away < 4 && leap(w, m, "dive"));
    if (low ? left < 0.24 + this.err * 0.4 && d < 3.4 && d > 0.5 : left < 0.36 + this.err && d < 2.4 && (b.loose || b.aim.z > m.tall * 0.86)) leap(w, m, low ? "dive" : "jump");
  }
  private runs(m: Man) {
    const w = this.free;
    if (w.held || w.dead) return void (m.stick = w.held === m.id ? [0, 1] : [0, 0]);
    if (w.ball && this.t - this.gone > 0.3 + this.effortless) {
      this.plays(m, 0);
      return void (m.leap || (m.stick = [m.stick[0] * this.effort, m.stick[1] * this.effort]));
    }
    const leg = [...this.route].reverse().find((r) => this.t >= r.at)!;
    m.stick = [Math.sin(leg.way) * this.effort, Math.cos(leg.way) * this.effort];
  }
  /** How far he stays on top of his man while they run, yards. */
  private get over() {
    return COVER.over[0] + (COVER.over[1] - COVER.over[0]) * this.level;
  }
  /** How much of it he sees coming. */
  private get read() {
    return COVER.read[0] + (COVER.read[1] - COVER.read[0]) * this.level;
  }
  /** This near the man he turns and runs with him: the better, the earlier. */
  private get turns() {
    return COVER.turns[0] + (COVER.turns[1] - COVER.turns[0]) * this.level;
  }
  /** With the ball coming he goes for it himself: to where it can first be reached, on the ball's side of the man and not behind him, and up so that he is at his top there. */
  private fights(m: Man) {
    const w = this.free, b = w.ball!, r = this.wr;
    if (b.loose || b.aim.z < m.tall * 0.86) return this.plays(m, -0.25);
    const s = fallsTo(b, m.tall * (COVER.high[0] + (COVER.high[1] - COVER.high[0]) * this.level));
    const left = s ?? b.aim.t - w.t, p = ballIn(b, left), aside = (m.x < r.x ? -1 : 1) * COVER.aside;
    if (s === null || left < 0.02) return this.plays(m, -0.25);
    const dx = p.x + aside - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), need = Math.min(1, d / Math.max(0.12, left) / m.top + 0.04);
    m.stick = d < 0.15 ? [0, 0] : [(dx / d) * need, (dy / d) * need];
    if (!m.leap && m.down <= 0 && left < 0.36 + this.err && d < 3.4) leap(w, m, "jump");
  }
  private covers(m: Man) {
    const w = this.free, r = this.wr;
    this.past.push({ t: this.t, x: r.x, y: r.y, vx: r.vx, vy: r.vy });
    if (this.past.length > 90) this.past.shift();
    if (w.held || w.dead) {
      const c = w.men.find((x) => x.id === w.held);
      return void (m.stick = c && c !== m ? toward(m, c.x + c.vx * 0.25, c.y + c.vy * 0.25) : c === m ? [0, -1] : [0, 0]);
    }
    if (w.ball && this.t - this.gone > this.react) return this.fights(m);
    // He sees what the man did a moment ago, not what he is doing.
    const was = this.past.find((p) => p.t >= this.t - this.react) ?? this.past[0]!;
    // On top of him he gives ground early and then runs with him, a step inside; passed, he chases.
    // (And he reads how fast that was going, so he knows about where the man is by now; a change of mind he only sees late.)
    const y0 = was.y + was.vy * this.react * this.read, x0 = was.x + was.vx * this.react * this.read;
    const gap = m.y - y0, up = was.vy > 3, inside = r.x < FIELD_W / 2 ? 0.8 : -0.8;
    // (Until then he backs off with his eyes on him.)
    if (gap > this.turns) return void (m.stick = [Math.max(-0.4, Math.min(0.4, (x0 + inside - m.x) * 0.4)), 0.35]);
    if (up && gap > 0.4) {
      // Running with him: his speed, a little less while there is ground to give, and never flat-footed.
const x = Math.max(-0.7, Math.min(0.7, (x0 + inside + was.vx * 0.35 - m.x) * 0.5)), y = Math.max(0.3, Math.min(1, (was.vy + (this.over - gap) * 2.2) / m.top));
      return void (m.stick = [x, y]);
    }
    const easy = gap < 4.2 ? 1 : 0.3;
    m.stick = toward(m, x0 + inside + was.vx * 0.35, y0 + was.vy * (up ? 0.55 : 0.3) + (gap > 0 ? 1.4 : 0.2), easy);
  }
}
/** The computer's corner, from the worst to the best: how high he goes to get it (shares of his height), yards to his own side of the ball, how near his man is when he turns to run,
 *  how much of the man's running he reads ahead, yards he stays on top of him. */
export const COVER = { high: [1.2, 1.47] as [number, number], aside: 0.4, turns: [3.8, 4.5] as [number, number], read: [0.8, 1] as [number, number], over: [1, 2] as [number, number] };
const toward = (m: Man, x: number, y: number, k = 1): [number, number] => {
  const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy);
  return d < 0.2 ? [0, 0] : [(dx / d) * k * Math.min(1, d / 1.2), (dy / d) * k * Math.min(1, d / 1.2)];
};
