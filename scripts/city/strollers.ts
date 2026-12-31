/**
 * City · those who walk (the plain figures, and Dad and Mrs. Pell): on a pavement like people. They keep to the right, see him and each
 * other a few steps ahead and bend their way a little, wait where there is no room, and nobody walks through anybody or pushes him.
 * One of these for a street: `add` whoever walks, `step(t)` once a picture, `at()` for who is in his way. Pure but for `figs`.
 * Feet, seconds, radians (0 looks toward +z).
 */
import { he, pals } from "./notice";

export interface Figs {
  walker(i: number, x: number, z: number, turn: number, phase: number, how?: number): void;
  glance?(i: number, yaw: number): void;
}
export interface Way {
  figs: Figs;
  i: number;
  /** Where the walk begins, which way it goes and how far, before they come back. */
  x: number;
  z: number;
  turn: number;
  far: number;
  /** How far one whole stride takes them, and their pace (feet a second). */
  stride: number;
  pace: number;
  /** How far along they are to begin with. */
  off: number;
  /** Who of the same `figs` walks beside them: one pace with them, and they talk. */
  pal?: number;
}
export interface Body2 {
  x: number;
  z: number;
  /** How wide (half), and how fast they go. */
  r: number;
  vx?: number;
  vz?: number;
}
type Walker = Way & { px: number; pz: number; vx: number; vz: number; back: boolean; h: number; went: number; wait: number; rest: number; how: number; reach: number; look: number; side: number; seen: number; keen?: number | undefined; away?: boolean };

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Half of somebody who walks; how far ahead they look (seconds); how far off their line they go at the most; how far right of it they keep. */
export const WIDE = 0.85;
const AHEAD = 2.4;
const OFF = 3.4;
const RIGHT = 0.85;
/** Half of him, and a hand's width. */
const HIM = 1.15;

/** From how far they see him come: 16 feet for somebody on foot, two and a half seconds of the way for somebody faster. */
export const sight = (speed: number): number => (speed <= 19 ? 16 : Math.min(72, 16 + (speed - 19) * 5.4));
/** A stride shorter than this is a child's. */
const SMALL = 3.8;
/** How quick (of the plain pace) and how long a step (of the whole one). */
const GAITS: readonly (readonly [number, number])[] = [[1, 1], [1, 0.8], [1, 1.12], [1, 0.9], [1, 1]];

/** How much room somebody who stands or walks takes, as a post (feet, their half). At 0.9 a hat or a board's nose went into them. */
export const SOMEBODY = 1.25;
/** So near already that it holds him no more: he can always walk away. (0.95: half of him, walk-map.ts.) */
export const touching = (w: { x: number; z: number; r: number }, me: { x: number; z: number }): boolean => Math.hypot(w.x - me.x, w.z - me.z) < w.r + 0.95;

export class Strollers {
  readonly all: Walker[] = [];
  private last = NaN;
  /** `may`: can somebody stand here at all (walls, stands)? `more`: who else is about: who stands, and who goes by rules of their own. */
  constructor(
    private readonly may: (x: number, z: number) => boolean = () => true,
    private readonly more: () => readonly Body2[] = () => [],
  ) {}

  add(w: Way) {
    const m = w.off % (2 * w.far);
    const back = m >= w.far;
    const along = back ? 2 * w.far - m : m;
    const [fx, fz] = [Math.sin(w.turn), Math.cos(w.turn)];
    // Not all at one gait: some stroll in short steps, some have somewhere to be.
    const [quick, reach] = GAITS[(w.pal === undefined ? w.i : Math.min(w.i, w.pal)) % GAITS.length]!;
    this.all.push({ ...w, pace: w.pace * quick, reach, px: w.x + fx * along, pz: w.z + fz * along, vx: 0, vz: 0, back, h: w.turn + (back ? Math.PI : 0), went: w.off, wait: 0, rest: 0, how: 1, look: 0, side: 0, seen: 0 });
  }
  /** He is out, or not at this hour: then nobody has to go round him. */
  here(figs: Figs, i: number, on: boolean) {
    for (const w of this.all) if (w.figs === figs && w.i === i) w.away = !on;
  }
  /** Who is where, for whoever has to go round them. */
  at(): [number, number][] {
    return this.all.filter((w) => !w.away).map((w) => [w.px, w.pz]);
  }
  bodies(): Body2[] {
    return this.all.filter((w) => !w.away).map((w) => ({ x: w.px, z: w.pz, r: WIDE, vx: w.vx, vz: w.vz }));
  }

  step(t: number) {
    const dt = Number.isNaN(this.last) ? 0 : clamp(t - this.last, 0, 0.1);
    this.last = t;
    const him: Body2 | null = he.on ? { x: he.x, z: he.z, r: HIM, vx: he.vx, vz: he.vz } : null;
    const rest = pals.length ? [...this.more(), ...pals] : this.more();
    for (const w of this.all) if (dt > 0 && !w.away) this.go(w, dt, him, rest);
    for (const w of this.all) {
      w.figs.walker(w.i, w.px, w.pz, w.h, w.went / w.stride, w.how);
      w.figs.glance?.(w.i, w.look);
    }
  }

  private go(w: Walker, dt: number, him: Body2 | null, rest: readonly Body2[]) {
    const dir = w.back ? -1 : 1;
    const [fx, fz] = [Math.sin(w.turn) * dir, Math.cos(w.turn) * dir];
    // To the right of whoever goes this way.
    const [rx, rz] = [-fz, fx];
    const [ox, oz] = [w.px - w.x, w.pz - w.z];
    const along = (ox * Math.sin(w.turn) + oz * Math.cos(w.turn)) * dir + (w.back ? w.far : 0);
    const off = ox * rx + oz * rz;
    const left = w.far - along;
    // Where he would go with nobody about: on, and over to his side of the line. (Slower to the end of it.)
    let [ahead, across] = [w.pace * clamp(left / 1.4, 0.25, 1), clamp((RIGHT - off) * 1.1, -1.4, 1.4)];
    // A child he comes by, going their way, runs along with him for a few steps. Once, till he has gone off again.
    if (w.stride < SMALL && him) {
      const far = Math.hypot(him.x - w.px, him.z - w.pz);
      if (w.keen === undefined && far < 9 && (him.vx ?? 0) * fx + (him.vz ?? 0) * fz > 2) w.keen = 1.7;
      else if (far > 24) w.keen = undefined;
    }
    if (w.keen !== undefined && w.keen > 0) {
      w.keen -= dt;
      ahead *= 1.6;
    }
    if (w.rest > 0) [ahead, across, w.rest] = [0, 0, w.rest - dt];

    // ── who is in the way, now or in a moment ──
    let [push, brake] = [0, 1];
    let blocked = false;
    const sees = (o: Body2, him2: boolean) => {
      const [dx, dz] = [o.x - w.px, o.z - w.pz];
      const far = Math.hypot(dx, dz);
      // (Him on a skateboard they see coming from further off, and are out of his way in good time.)
      if (far > (him2 && he.board ? sight(Math.hypot(o.vx ?? 0, o.vz ?? 0)) : 16)) return;
      const need = o.r + WIDE + (him2 ? 0.5 : 0.25);
      const [ux, uz] = [fx * ahead - (o.vx ?? 0), fz * ahead - (o.vz ?? 0)];
      const s = ux * ux + uz * uz;
      const t = s > 0.01 ? clamp((dx * ux + dz * uz) / s, 0, AHEAD) : 0;
      // (How it will be when they are nearest: the other ahead of him by `a`, to his right by `b`.)
      const [ex, ez] = [dx - ux * t, dz - uz * t];
      const b = ex * rx + ez * rz;
      const d = Math.hypot(ex, ez);
      const front = dx * fx + dz * fz;
      if (d < need && (front > -0.4 || far < need)) {
        // Round on the side that is nearer; head on, each to his right. The one he has begun is the one he keeps to.
        const sd = Math.abs(b) > 0.35 ? -Math.sign(b) : w.side || 1;
        if (!w.side || far > 5) w.side = sd;
        const k = (1 - d / need) * (1 - (t / AHEAD) * 0.65);
        push += w.side * k * 6.5;
      }
      // Right in front of him: he slows down, and stands before he is there.
      const lat = Math.abs(dx * rx + dz * rz);
      if (front > 0 && lat < need * 0.85 && front < need + 2.2) {
        const slow = clamp((front - need - 0.15) / 1.8, 0, 1);
        if (slow < brake) brake = slow;
        if (slow < 0.15) blocked = true;
      }
    };
    if (him) sees(him, true);
    for (const o of this.all) if (o !== w && !o.away && !(o.figs === w.figs && o.i === w.pal)) sees({ x: o.px, z: o.pz, r: WIDE, vx: o.vx, vz: o.vz }, false);
    for (const o of rest) sees(o, false);
    if (!push) w.side = 0;
    w.wait = blocked ? w.wait + dt : Math.max(0, w.wait - dt * 2);
    // (No room ahead: past them sideways. And if that doesn't go either he thinks better of it and turns back.)
    if (brake < 0.9) push += (w.side || 1) * 3.4 * (1 - brake);
    if (w.wait > 4.5) {
      this.turns(w);
      return;
    }
    across = clamp(across + push, -4.2, 4.2);
    // (Past him sideways he still gets on a little: nobody stands there and thinks about it.)
    ahead *= Math.max(brake, w.wait > 0.5 ? 0.12 : 0);
    // (Never further from his line than he may.)
    if (Math.abs(off) > OFF && Math.sign(across) === Math.sign(off)) across = -Math.sign(off) * 0.6;

    const [tx, tz] = [fx * ahead + rx * across, fz * ahead + rz * across];
    const e = 1 - Math.exp(-7 * dt);
    w.vx += (tx - w.vx) * e;
    w.vz += (tz - w.vz) * e;
    let [nx, nz] = [w.px + w.vx * dt, w.pz + w.vz * dt];
    // Nobody inside anybody, whatever came of it: it is always the one who walks who gives way.
    const parts = (o: Body2, gap: number) => {
      const [dx, dz] = [nx - o.x, nz - o.z];
      const d = Math.hypot(dx, dz);
      const need = o.r + WIDE + gap;
      if (d >= need) return;
      const [ax, az] = d > 0.02 ? [dx / d, dz / d] : [rx, rz];
      const m = Math.min(need - d, 9 * dt);
      [nx, nz] = [nx + ax * m, nz + az * m];
    };
    for (const o of this.all) if (o !== w && !o.away) parts({ x: o.px, z: o.pz, r: WIDE }, -0.35);
    for (const o of rest) parts(o, -0.35);
    if (him) parts(him, 0.5); // (Half a foot more than each other: at arm's length from the lens he is otherwise inside them.)
    // (Where the line itself goes over ground that isn't for walking, he may as well.)
    if (!this.may(nx, nz) && this.may(w.px, w.pz)) {
      if (this.may(nx, w.pz)) nz = w.pz;
      else if (this.may(w.px, nz)) nx = w.px;
      else [nx, nz] = [w.px, w.pz];
    }
    const [mx, mz] = [nx - w.px, nz - w.pz];
    [w.px, w.pz] = [nx, nz];
    const v = Math.hypot(mx, mz) / dt;

    // ── his legs, the way he faces, his head ──
    const face = v > 0.5 ? Math.atan2(mx, mz) : w.rest > 0 ? w.h : Math.atan2(fx, fz);
    // (He goes a little sideways round somebody: he doesn't turn his back on where he is going.)
    const mean = Math.atan2(fx, fz) + clamp(near(face - Math.atan2(fx, fz)), -0.9, 0.9);
    const round = near(mean - w.h);
    // (Coming about where he stands he steps round: nobody swivels on two still feet.)
    const most = 4 * dt;
    const swung = clamp(round * Math.min(1, dt * 7), -most, most);
    w.h += swung;
    const about = v < 0.25 && Math.abs(swung) > 0.4 * dt;
    const how = about ? 0.35 : v < 0.25 ? 0 : clamp(v / w.pace, 0.35, 1) * w.reach;
    w.how += clamp(how - w.how, -4.5 * dt, 4.5 * dt);
    // (The legs go round by the ground covered, at the step's own length: the feet stay where they touch.)
    w.went += (about ? Math.abs(swung) * 0.9 : v * dt) / Math.max(0.35, w.how);
    let look = 0;
    if (him) {
      const [dx, dz] = [him.x - w.px, him.z - w.pz];
      const far = Math.hypot(dx, dz);
      const a = near(Math.atan2(dx, dz) - w.h);
      // A glance as they pass: not at once, and not for long.
      w.seen = far < 12 && Math.abs(a) < 1.7 ? w.seen + dt : Math.max(0, w.seen - dt * 0.4);
      if (w.seen > 0.25 && w.seen < 2.6 + (w.i % 3) * 0.7 && far < 12) look = clamp(a, -1.15, 1.15);
    }
    // Beside their friend: each in turn has something to say, and looks across at them.
    const pal = w.pal === undefined ? undefined : this.all.find((o) => o.figs === w.figs && o.i === w.pal && !o.away);
    if (pal && !look && Math.sin(w.went * 0.42 + (w.i > pal.i ? Math.PI : 0)) > -0.15) look = clamp(near(Math.atan2(pal.px - w.px, pal.pz - w.pz) - w.h), -0.95, 0.95);
    w.look += (look - w.look) * (1 - Math.exp(-7 * dt));
    if (left < 0.35 && w.rest <= 0) this.turns(w);
  }
  /** At the end of his way, or it doesn't go on: a moment, and back. */
  private turns(w: Walker) {
    w.back = !w.back;
    w.rest = 0.25 + ((w.i * 7 + Math.floor(w.went)) % 5) * 0.22;
    w.wait = w.side = 0;
  }
}

/** Somebody who stands: his place, the way he looks, and `at`, where he is just now ([x, z], kept up to date in place: whoever has to go round him reads it). */
export interface Stander {
  figs: Figs;
  i: number;
  turn: number;
  stride: number;
  at: [number, number];
  /** Now they stay where they are: he is talking with them, or they are in a scene. */
  busy?: () => boolean;
}
/**
 * Those who stand about make room: he comes at one of them on foot or on his board, and they take a step or two to the side, legs and all, look after him, and go back to where they
 * were once he is by. (They stood like posts, and he had to go round every one.) Never into a wall or into somebody else.
 */
export class Aside {
  private last = NaN;
  private readonly all: (Stander & { x: number; z: number; went: number; how: number; h: number })[] = [];
  constructor(private readonly may: (x: number, z: number) => boolean = () => true, private readonly more: () => readonly Body2[] = () => []) {}
  /** Gives back how to say that their place is another one now (with the hour): they are there at once. */
  add(s: Stander): (x: number, z: number, turn: number) => void {
    const one = { ...s, at: s.at, x: s.at[0], z: s.at[1], went: s.i * 0.37, how: 0, h: 0 };
    this.all.push(one);
    return (x, z, turn) => void (([one.x, one.z, one.turn] = [x, z, turn]), (one.at[0] = x), (one.at[1] = z));
  }
  step(t: number) {
    const dt = Number.isNaN(this.last) ? 0 : clamp(t - this.last, 0, 0.1);
    this.last = t;
    if (!dt) return;
    const v = he.on ? Math.hypot(he.vx, he.vz) : 0, [fx, fz] = v > 1.5 ? [he.vx / v, he.vz / v] : [0, 0];
    for (const s of this.all) {
      // (Nobody about and he is home: nothing to work out.)
      const home = Math.hypot(s.at[0] - s.x, s.at[1] - s.z), far = he.on ? Math.hypot(he.x - s.x, he.z - s.z) : 99;
      if (far > 40 && home < 0.02 && !s.how) continue;
      let [wx, wz] = [s.x, s.z];
      const [dx, dz] = [s.x - he.x, s.z - he.z], front = dx * fx + dz * fz, side = dx * -fz + dz * fx, room = HIM + WIDE + 0.45;
      if (s.busy?.()) [wx, wz] = s.at;
      else if (v > 1.5 && front > -1.6 && front < (he.board ? Math.min(46, sight(v)) : 10) && Math.abs(side) < room) {
        const near = side >= 0 ? 1 : -1;
        for (const k of [near, -near]) {
          const by = k * room - side, [x, z] = [s.x - fz * by, s.z + fx * by];
          if (Math.abs(by) > 3.6 || !this.may(x, z) || !this.may((x + s.x) / 2, (z + s.z) / 2) || this.more().some((o) => Math.hypot(o.x - x, o.z - z) < o.r + WIDE - 0.2) || this.all.some((o) => o !== s && Math.hypot(o.at[0] - x, o.at[1] - z) < WIDE * 1.7)) continue;
          [wx, wz] = [x, z];
          break;
        }
      } else if (far < 4.5 && home > 0.05) [wx, wz] = s.at;
      const [ex, ez] = [wx - s.at[0], wz - s.at[1]], left = Math.hypot(ex, ez), pace = (he.board && far < 46 ? 9 : 5.5) * Math.min(1, left / 0.5 + 0.2), go = Math.min(left, pace * dt);
      // (Not into him, whatever comes: then he waits.)
      if (left > 0.01) {
        const [nx, nz] = [s.at[0] + (ex / left) * go, s.at[1] + (ez / left) * go];
        if (!he.on || Math.hypot(nx - he.x, nz - he.z) > HIM + WIDE - 0.3 || Math.hypot(nx - he.x, nz - he.z) > Math.hypot(s.at[0] - he.x, s.at[1] - he.z)) (s.at[0] = nx), (s.at[1] = nz), (s.went += go / s.stride);
      }
      s.how += clamp((go > 0.4 * dt ? 0.55 : 0) - s.how, -5 * dt, 7 * dt);
      s.figs.walker(s.i, s.at[0], s.at[1], s.turn, s.how > 0.02 ? s.went : 0, s.how > 0.02 ? s.how : 0);
      const a = near(Math.atan2(he.x - s.at[0], he.z - s.at[1]) - s.turn);
      s.figs.glance?.(s.i, (s.h += clamp((he.on && far < 11 && Math.abs(a) < 1.7 ? clamp(a, -1.1, 1.1) : 0) - s.h, -4 * dt, 4 * dt)));
    }
  }
}

/**
 * Somebody who goes round a loop of their own (Dad, Mrs. Pell with Biscuit): `along(dt)` is how far on they are; they slow down and
 * stand before they walk into anybody, and after a moment go round, `aside` feet to their right.
 */
export class Loop {
  private s = NaN;
  private speed = 0;
  private wait = 0;
  private over = 0;
  aside = 0;
  constructor(
    private readonly pace: number,
    private readonly place: (s: number) => readonly [x: number, z: number, turn: number],
    private readonly more: () => readonly Body2[],
    private readonly wide = 1.1,
    /** Where on the round they begin (feet along it). Not said: where the clock would have them. */
    private readonly begin?: number,
  ) {}
  /** Where they are now, which way they go, and how fast. */
  step(t: number, dt: number): { x: number; z: number; turn: number; speed: number } {
    if (Number.isNaN(this.s)) [this.s, this.speed] = [this.begin ?? this.pace * t, this.pace];
    const [x0, z0, h] = this.place(this.s);
    const [fx, fz] = [Math.sin(h), Math.cos(h)];
    const [rx, rz] = [-fz, fx];
    const [x, z] = [x0 + rx * this.aside, z0 + rz * this.aside];
    let want = this.pace;
    let close = false;
    const sees = (o: Body2) => {
      const [dx, dz] = [o.x - x, o.z - z];
      const front = dx * fx + dz * fz;
      const lat = dx * rx + dz * rz;
      const need = o.r + this.wide;
      if (front < -need || front > need + 5) return;
      // (Side by side already: whoever is behind lets the other go first.)
      if (front > 0.02 && Math.hypot(dx, dz) < need + 0.5) want = 0;
      if (Math.abs(lat) < need) {
        close = true;
        if (front > 0) want = Math.min(want, this.pace * clamp((front - need - 0.3) / 2.5, 0, 1));
      } else if (Math.abs(lat - this.aside) < need + 0.6) close = true;
    };
    if (he.on) sees({ x: he.x, z: he.z, r: HIM });
    for (const o of this.more()) sees(o);
    if (dt > 0) {
      this.wait = want < 0.4 ? this.wait + dt : Math.max(0, this.wait - dt);
      if (this.wait > 1.4) this.over = 3.1;
      else if (!close) this.over = 0;
      // (Stepping aside he goes on slowly, or he would never get round.)
      const step = clamp(this.over - this.aside, -1.9 * dt, 1.9 * dt);
      this.aside += step;
      if (Math.abs(step) > 0.4 * dt) want = Math.max(want, this.aside > 1.6 ? 1.6 : 0.5);
      this.speed += clamp(want - this.speed, -14 * dt, 7 * dt);
      this.s += Math.max(0, this.speed) * dt;
    }
    return { x, z, turn: h, speed: Math.max(0, this.speed) };
  }
}

/**
 * Somebody whose whole round is written by the clock (the porter with his hand truck, who gets on and off the tram): with him in their
 * way their clock stands still, and afterwards it hurries until it is right again. `time` once a picture; `now` between.
 */
export class Patience {
  private late = 0;
  private last = NaN;
  private rate = 1;
  private waited = 0;
  constructor(
    private readonly at: (t: number) => { x: number; z: number; turn: number } | null,
    /** How far ahead of them what they push reaches, and how late they may be at the most (seconds: the tram doesn't wait). */
    private readonly reach = 0,
    private readonly most = 25,
  ) {}
  get now() {
    return Number.isNaN(this.last) ? 0 : this.last - this.late;
  }
  time(t: number): number {
    const dt = Number.isNaN(this.last) ? 0 : clamp(t - this.last, 0, 0.1);
    this.last = t;
    const p = this.at(t - this.late);
    let stop = false;
    if (p && he.on) {
      const [dx, dz] = [he.x - p.x, he.z - p.z];
      const front = dx * Math.sin(p.turn) + dz * Math.cos(p.turn);
      const lat = Math.abs(dx * Math.cos(p.turn) - dz * Math.sin(p.turn));
      stop = front > -0.2 && front < HIM + WIDE + this.reach + 0.9 && lat < HIM + WIDE - 0.1;
    }
    // (Not for ever: he who stands there on purpose is walked past at last.)
    this.waited = stop ? this.waited + dt : Math.max(0, this.waited - dt);
    const want = stop && this.late < this.most && this.waited < 20 ? 0 : this.late > 0 ? 1.4 : 1;
    this.rate += clamp(want - this.rate, -6 * dt, 3 * dt);
    this.late = Math.max(0, this.late + (1 - this.rate) * dt);
    return t - this.late;
  }
}
