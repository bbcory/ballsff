/**
 * Rebuild NBA · Gameday — the game itself. Pure: no drawing, no clock, no Math.random.
 *
 * One HoopSim is one stretch of basketball stepped 60 times a second. Everything a person (or the computer) does
 * is an INPUT recorded with the step it happened on; the same seed, players and inputs always give the same game,
 * step for step. That one rule is what lets a played game be saved, checked, finished by the engine if you leave,
 * and played between two phones. Both sides are players: `side` 0 has the ball first, 1 defends.
 *
 * Ratings set the limits (how fast he moves, what his shot is worth, how wide his timing window is); the thumb
 * decides inside them. Tuning numbers that touch make chances live in shot.ts next to the engine's own.
 */
import { makeRng, type Rng } from "@/lib/games/rng";
import type { NAttrs, NPos, NTend } from "../types";
import { clamp, CT, rimDist } from "./court";
import { flightSteps, HOLD_MAX, IDEAL, judge, LIFT, perfectHalf, readShot, SHOT, shotRating, type Grade, type ShotKind, type ShotRead } from "./shot";

export type { Grade, ShotKind, ShotRead } from "./shot";

export const HZ = 60;
const DT = 1 / HZ;

/** What the game needs to know about a player. Built from a league player or a pack player. */
export interface PPlayer {
  id: string;
  n: string;
  j: string;
  p: NPos;
  /** Height in inches. */
  ht: number;
  a: NAttrs;
  td: NTend;
}
export const toPlayer = (p: { id: string; n: string; j: string; p: NPos; ht: number; a: NAttrs; td: NTend }): PPlayer => ({ id: p.id, n: p.n, j: p.j, p: p.p, ht: p.ht, a: p.a, td: p.td });

export interface ShotState {
  kind: ShotKind;
  /** Steps since SHOOT went down; the top of the jump; when the feet leave the floor. */
  t: number;
  ideal: number;
  lift: number;
  /** Step of the release counted from the press, or −1 while the ball is still in his hands. */
  rel: number;
  read: ShotRead;
  /** Half-widths of the perfect and good windows (steps), for the cue on the floor. */
  pw: number;
  gw: number;
  /** A computer player's shot: released at the top, worth exactly the rating. */
  auto: boolean;
  /** How open he was at the gather (a closeout after that still counts against him). */
  open: number;
  /** Where he took off from. */
  gx: number;
  gy: number;
}

export interface Ent {
  i: number;
  side: 0 | 1;
  pl: PPlayer;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Facing, radians (0 = toward +x). */
  dir: number;
  /** Feet off the floor. */
  z: number;
  act: "idle" | "shoot";
  shot: ShotState | null;
  /** Steps since his last release (for the follow-through), 999 when long ago. */
  since: number;
  st: { fga: number; fgm: number; tpa: number; tpm: number; pts: number };
}

export interface Flight {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  t: number;
  T: number;
  peak: number;
  make: boolean;
  swish: boolean;
  /** An air ball never touches the rim. */
  air: boolean;
  shooter: number;
  three: boolean;
  kind: ShotKind;
  /** Where a miss kicks off to: speed across the floor and up. */
  bx: number;
  by: number;
  bz: number;
}

export interface Ball {
  state: "held" | "shot" | "pass" | "loose" | "net";
  holder: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fl: Flight | null;
  /** A pass in the air: who it is going to and how far along it is. */
  to: number;
  pt: number;
  pT: number;
  px: number;
  py: number;
  pz: number;
  /** Steps since the last shot was decided. */
  dead: number;
}

export type Ev =
  | { k: "gather"; n: number; e: number; kind: ShotKind }
  | { k: "release"; n: number; e: number; grade: Grade; err: number; delta: number; chance: number; base: number; kind: ShotKind; three: boolean; dist: number; auto: boolean }
  | { k: "make"; n: number; e: number; pts: number; swish: boolean; kind: ShotKind; grade: Grade }
  | { k: "miss"; n: number; e: number; air: boolean; kind: ShotKind }
  | { k: "bounce"; n: number; v: number }
  | { k: "feed"; n: number; e: number }
  | { k: "catch"; n: number; e: number };

/** One recorded input: [step, side, code, a, b]. Codes: 0 stick (a, b = −127…127), 1 SHOOT down, 2 SHOOT up. */
export type Input = [number, 0 | 1, number, number, number];
export const IN = { stick: 0, shootDown: 1, shootUp: 2 } as const;

export interface SimOptions {
  seed: number;
  /** The five (or fewer) on each side. */
  off: PPlayer[];
  def?: PPlayer[];
  /** Shootaround: the ball comes back to the shooter after every shot. */
  feed?: boolean;
  /** Difficulty: steps added to (positive) or taken off the timing windows of side 0; side 1 gets the opposite. */
  ease?: number;
  /** Where the offense starts: [x, y] per player. */
  spots?: [number, number][];
}

/** Top speed in feet a second, with and without the ball. */
export const topSpeed = (a: NAttrs, ball: boolean) => (13.5 + (a.ath - 70) * 0.085) * (ball ? clamp(0.86 + (a.hnd - 70) * 0.0025, 0.78, 0.95) : 1);
const ACCEL = 46;
const BRAKE = 60;
const G = 32.2;

export class HoopSim {
  readonly opts: SimOptions;
  readonly rng: Rng;
  readonly ents: Ent[] = [];
  readonly ball: Ball;
  /** Steps played. */
  n = 0;
  /** The stick of each side (−1…1) and which player each side has. */
  readonly sx: [number, number] = [0, 0];
  readonly sy: [number, number] = [0, 0];
  readonly ctrl: [number, number] = [0, -1];
  readonly inputs: Input[] = [];
  readonly events: Ev[] = [];

  constructor(opts: SimOptions) {
    this.opts = opts;
    this.rng = makeRng(opts.seed);
    const spots = opts.spots ?? [[CT.rimX, CT.ftY]];
    opts.off.forEach((pl, k) => this.ents.push(this.make(pl, 0, spots[k]?.[0] ?? CT.rimX, spots[k]?.[1] ?? CT.ftY + 4 * k)));
    (opts.def ?? []).forEach((pl, k) => this.ents.push(this.make(pl, 1, CT.rimX + (k - 2) * 5, CT.rimY + 8)));
    const h = this.ents[0]!;
    this.ball = { state: "held", holder: 0, x: h.x, y: h.y, z: 3.5, vx: 0, vy: 0, vz: 0, fl: null, to: -1, pt: 0, pT: 0, px: 0, py: 0, pz: 0, dead: 0 };
  }

  private make(pl: PPlayer, side: 0 | 1, x: number, y: number): Ent {
    return { i: this.ents.length, side, pl, x, y, vx: 0, vy: 0, dir: -Math.PI / 2, z: 0, act: "idle", shot: null, since: 999, st: { fga: 0, fgm: 0, tpa: 0, tpm: 0, pts: 0 } };
  }

  // ── inputs ────────────────────────────────────────────────────────────────

  private rec(side: 0 | 1, code: number, a = 0, b = 0) {
    const inp: Input = [this.n, side, code, a, b];
    this.inputs.push(inp);
    this.apply(inp);
  }

  /** Steer. dx, dy are −1…1 in floor directions (+x toward the right sideline, +y away from the basket). */
  stick(side: 0 | 1, dx: number, dy: number) {
    const m = Math.hypot(dx, dy);
    const k = m > 1 ? 1 / m : 1;
    const a = Math.round(dx * k * 127);
    const b = Math.round(dy * k * 127);
    if (a === Math.round(this.sx[side] * 127) && b === Math.round(this.sy[side] * 127)) return;
    this.rec(side, IN.stick, a, b);
  }
  shootDown(side: 0 | 1) {
    this.rec(side, IN.shootDown);
  }
  shootUp(side: 0 | 1) {
    this.rec(side, IN.shootUp);
  }

  /** Apply one input (live or replayed). Inputs that make no sense right now do nothing. */
  apply(inp: Input) {
    const [, side, code, a, b] = inp;
    if (code === IN.stick) {
      this.sx[side] = clamp(a, -127, 127) / 127;
      this.sy[side] = clamp(b, -127, 127) / 127;
      return;
    }
    const e = this.ents[this.ctrl[side]];
    if (!e) return;
    if (code === IN.shootDown) this.gather(e, false);
    else if (code === IN.shootUp && e.shot && e.shot.rel < 0 && !e.shot.auto) this.release(e);
  }

  // ── reading the floor ─────────────────────────────────────────────────────

  /** −1 smothered … 1 nobody near. With no defense on the floor every shot is open. */
  openness(e: Ent): number {
    let near = 99;
    for (const d of this.ents) {
      if (d.side === e.side) continue;
      const dist = Math.hypot(d.x - e.x, d.y - e.y);
      // A taller, longer defender bothers a shot from further off.
      near = Math.min(near, dist - (d.pl.ht - 78) * 0.04);
    }
    return clamp((near - 4.2) / 3.4, -1, 1);
  }

  /** How much of his speed is carrying him at the basket (0…1). */
  private toward(e: Ent): number {
    const d = rimDist(e.x, e.y) || 1;
    const sp = (e.vx * (CT.rimX - e.x) + e.vy * (CT.rimY - e.y)) / d;
    return clamp(sp / 7, -1, 1);
  }

  /** What a shot from where this player stands would be worth right now. */
  peek(e: Ent): ShotRead {
    return readShot(e.pl.a, e.pl.ht, e.x, e.y, this.openness(e), Math.hypot(e.vx, e.vy), this.toward(e));
  }

  private easeFor(side: 0 | 1) {
    const v = this.opts.ease ?? 0;
    return side === 0 ? v : -v;
  }

  // ── shooting ──────────────────────────────────────────────────────────────

  /** SHOOT goes down: he gathers and goes up. */
  gather(e: Ent, auto: boolean) {
    if (e.act !== "idle" || this.ball.state !== "held" || this.ball.holder !== e.i) return;
    const read = this.peek(e);
    const press = clamp(-this.openness(e), 0, 1);
    const pw = perfectHalf(shotRating(e.pl.a, read.spot), read.kind, press, this.easeFor(e.side));
    e.act = "shoot";
    e.shot = { kind: read.kind, t: 0, ideal: IDEAL[read.kind], lift: LIFT[read.kind], rel: -1, read, pw, gw: pw + SHOT.goodPad, auto, open: this.openness(e), gx: e.x, gy: e.y };
    this.events.push({ k: "gather", n: this.n, e: e.i, kind: read.kind });
  }

  /** The ball leaves his hand. Everything about the shot is decided here. */
  private release(e: Ent) {
    const s = e.shot!;
    s.rel = s.t;
    e.since = 0;
    // The read was taken at the gather; a defender who closed out since then still counts.
    const open = this.openness(e);
    const worth = (o: number) => (s.read.spot === 0 ? (o >= 0 ? o * SHOT.openRim : o * SHOT.tightRim) : o >= 0 ? o * SHOT.open : o * SHOT.tight);
    const closed = open < s.open ? worth(open) - worth(s.open) : 0;
    const read = closed < 0 ? { ...s.read, base: clamp(s.read.base + closed, 0.01, 0.985) } : s.read;
    const press = clamp(-open, 0, 1);
    const tm = s.auto ? { grade: "ok" as Grade, delta: 0, err: 0 } : judge(s.t - s.ideal, shotRating(e.pl.a, read.spot), read, press, this.easeFor(e.side));
    const chance = clamp(read.base + tm.delta, 0.005, 0.995);
    // Always the same five draws a shot, so a replay never drifts.
    const r = [this.rng.next(), this.rng.next(), this.rng.next(), this.rng.next(), this.rng.next()] as const;
    const make = r[0] < chance;
    const bad = Math.abs(tm.err) - s.gw;
    const air = !make && s.kind === "jumper" && bad > 5 && r[1] < clamp((bad - 5) * 0.07, 0, 0.55);
    const ang = r[2] * Math.PI * 2;
    const off = make ? 0 : air ? 1.6 + r[3] * 1.4 : CT.rimR * (0.85 + r[3] * 0.35);
    // Misses come off long more than short on deep shots.
    const away = Math.atan2(e.y - CT.rimY, e.x - CT.rimX);
    const kick = away + (r[4] - 0.5) * 2.4 + (r[2] < 0.3 ? Math.PI : 0);
    const power = 3.5 + r[3] * 3 + read.dist * 0.16;
    const z0 = e.z + e.pl.ht / 12 + (s.kind === "dunk" ? 1.6 : 1.1);
    const fl: Flight = {
      x0: e.x + Math.cos(e.dir) * 0.6,
      y0: e.y + Math.sin(e.dir) * 0.6,
      z0,
      x1: CT.rimX + Math.cos(ang) * off,
      y1: CT.rimY + Math.sin(ang) * off + (air ? 0.4 : 0),
      z1: air ? CT.rimH - 1.2 : CT.rimH + (make ? 0 : 0.25),
      t: 0,
      T: flightSteps(read.dist, s.kind),
      peak: s.kind === "dunk" ? 0.2 : s.kind === "layup" ? 1.3 : 2.4 + read.dist * 0.17,
      make,
      swish: make && (tm.grade === "perfect" || r[1] < 0.5),
      air,
      shooter: e.i,
      three: read.three,
      kind: s.kind,
      bx: Math.cos(kick) * power,
      by: Math.sin(kick) * power,
      bz: 5 + r[1] * 7,
    };
    this.ball.state = "shot";
    this.ball.holder = -1;
    this.ball.fl = fl;
    e.st.fga++;
    if (read.three) e.st.tpa++;
    this.events.push({ k: "release", n: this.n, e: e.i, grade: tm.grade, err: tm.err, delta: tm.delta, chance, base: read.base, kind: s.kind, three: read.three, dist: read.dist, auto: s.auto });
    this.lastGrade = tm.grade;
  }
  private lastGrade: Grade = "ok";

  // ── one step ──────────────────────────────────────────────────────────────

  step() {
    this.n++;
    for (const e of this.ents) this.move(e);
    this.moveBall();
  }

  private move(e: Ent) {
    const has = this.ball.state === "held" && this.ball.holder === e.i;
    const mine = this.ctrl[e.side] === e.i;
    if (e.since < 999) e.since++;
    if (e.act === "shoot" && e.shot) {
      const s = e.shot;
      s.t++;
      if (s.kind === "jumper") {
        // Plant and go straight up; what speed he had carries him a little (a fade or a lean).
        const sp = Math.hypot(e.vx, e.vy);
        const cut = Math.max(0, sp - BRAKE * 0.55 * DT) / (sp || 1);
        e.vx *= cut;
        e.vy *= cut;
      } else if (s.rel < 0) {
        // Glide to the front of the rim so the top of the jump is at the basket.
        const d = rimDist(e.x, e.y) || 1;
        const tx = CT.rimX + ((e.x - CT.rimX) / d) * 1.5;
        const ty = CT.rimY + ((e.y - CT.rimY) / d) * 1.5;
        const left = Math.max(1, s.ideal - s.t) * DT;
        const vx = (tx - e.x) / left;
        const vy = (ty - e.y) / left;
        const sp = Math.hypot(vx, vy);
        const cap = Math.min(1, 17 / (sp || 1));
        e.vx = vx * cap;
        e.vy = vy * cap;
      } else {
        e.vx *= 0.9;
        e.vy *= 0.9;
      }
      // Up from the lift to the top at `ideal`, and back down as long again.
      const air = s.ideal - s.lift;
      const u = (s.t - s.lift) / air;
      const top = s.kind === "jumper" ? 1.9 + (e.pl.a.ath - 70) * 0.012 : s.kind === "dunk" ? 3 + (e.pl.a.ath - 70) * 0.03 : 2.3 + (e.pl.a.ath - 70) * 0.02;
      e.z = u <= 0 ? 0 : u >= 2 ? 0 : top * (1 - (u - 1) * (u - 1));
      e.dir = Math.atan2(CT.rimY - e.y, CT.rimX - e.x);
      if (s.auto && s.rel < 0 && s.t >= s.ideal) this.release(e);
      if (s.rel < 0 && s.t >= s.ideal + HOLD_MAX) this.release(e);
      if (s.rel >= 0 && u >= 2) {
        e.act = "idle";
        e.shot = null;
        e.z = 0;
      }
    } else {
      const top = topSpeed(e.pl.a, has);
      const tx = mine ? this.sx[e.side] * top : 0;
      const ty = mine ? this.sy[e.side] * top : 0;
      const dx = tx - e.vx;
      const dy = ty - e.vy;
      const need = Math.hypot(dx, dy);
      const rate = (tx === 0 && ty === 0 ? BRAKE : ACCEL) * (0.85 + (e.pl.a.ath - 70) * 0.006) * DT;
      if (need <= rate) {
        e.vx = tx;
        e.vy = ty;
      } else {
        e.vx += (dx / need) * rate;
        e.vy += (dy / need) * rate;
      }
      const sp = Math.hypot(e.vx, e.vy);
      const want = sp > 1.2 ? Math.atan2(e.vy, e.vx) : has ? Math.atan2(CT.rimY - e.y, CT.rimX - e.x) : e.dir;
      let turn = want - e.dir;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      e.dir += clamp(turn, -0.22, 0.22);
    }
    e.x = clamp(e.x + e.vx * DT, 1, CT.w - 1);
    e.y = clamp(e.y + e.vy * DT, 1, CT.half - 0.5);
    // Nobody runs through the stanchion or stands inside the backboard.
    if (e.y < CT.boardY + 0.6 && Math.abs(e.x - CT.rimX) < CT.boardHalf + 0.5 && e.z < 1) e.y = CT.boardY + 0.6;
  }

  private moveBall() {
    const b = this.ball;
    if (b.state === "held") {
      const h = this.ents[b.holder]!;
      b.x = h.x;
      b.y = h.y;
      b.z = 3.2 + h.z;
      return;
    }
    if (b.state === "shot" && b.fl) {
      const f = b.fl;
      f.t++;
      const u = Math.min(1, f.t / f.T);
      b.x = f.x0 + (f.x1 - f.x0) * u;
      b.y = f.y0 + (f.y1 - f.y0) * u;
      b.z = f.z0 + (f.z1 - f.z0) * u + f.peak * 4 * u * (1 - u);
      if (f.t >= f.T) this.land(f);
      return;
    }
    if (b.state === "pass") {
      const to = this.ents[b.to]!;
      b.pt++;
      const u = Math.min(1, b.pt / b.pT);
      b.x = b.px + (to.x - b.px) * u;
      b.y = b.py + (to.y - b.py) * u;
      b.z = b.pz + (3.6 - b.pz) * u + 1.2 * 4 * u * (1 - u);
      if (b.pt >= b.pT) {
        b.state = "held";
        b.holder = to.i;
        this.events.push({ k: "catch", n: this.n, e: to.i });
      }
      return;
    }
    // Through the net, or loose on the floor: gravity and a bounce that dies.
    b.dead++;
    b.vz -= G * DT;
    b.x += b.vx * DT;
    b.y += b.vy * DT;
    b.z += b.vz * DT;
    if (b.z < CT.ballR) {
      b.z = CT.ballR;
      if (b.vz < -3) this.events.push({ k: "bounce", n: this.n, v: -b.vz });
      b.vz = b.vz < -3 ? -b.vz * 0.62 : 0;
      b.vx *= 0.82;
      b.vy *= 0.82;
    }
    if (b.x < 0.5 || b.x > CT.w - 0.5) b.vx = -b.vx * 0.5;
    if (b.y < 0.5) b.vy = Math.abs(b.vy) * 0.5;
    b.x = clamp(b.x, 0.5, CT.w - 0.5);
    b.y = clamp(b.y, 0.5, CT.len - 0.5);
    if (this.opts.feed && b.dead >= (b.state === "net" ? 34 : 62) && b.fl) this.feed(b.fl.shooter);
  }

  private land(f: Flight) {
    const b = this.ball;
    const e = this.ents[f.shooter]!;
    b.dead = 0;
    if (f.make) {
      const pts = f.three ? 3 : 2;
      e.st.fgm++;
      e.st.pts += pts;
      if (f.three) e.st.tpm++;
      b.state = "net";
      b.x = CT.rimX;
      b.y = CT.rimY;
      b.z = CT.rimH - 0.3;
      b.vx = 0;
      b.vy = 0.6;
      b.vz = -9;
      this.events.push({ k: "make", n: this.n, e: e.i, pts, swish: f.swish, kind: f.kind, grade: this.lastGrade });
    } else {
      b.state = "loose";
      b.vx = f.bx;
      b.vy = f.by;
      b.vz = f.air ? -6 : f.bz;
      this.events.push({ k: "miss", n: this.n, e: e.i, air: f.air, kind: f.kind });
    }
  }

  /** Shootaround: the ball is thrown back out to the shooter. */
  private feed(to: number) {
    const b = this.ball;
    b.state = "pass";
    b.to = to;
    b.pt = 0;
    b.px = b.x;
    b.py = b.y;
    b.pz = Math.max(b.z, 2.5);
    const t = this.ents[to]!;
    b.pT = Math.round(clamp(Math.hypot(t.x - b.x, t.y - b.y) * 1.5, 14, 40));
    b.fl = null;
    this.events.push({ k: "feed", n: this.n, e: to });
  }

  /** Play the same inputs again from the start. The result is identical, step for step. */
  static replay(opts: SimOptions, inputs: readonly Input[], steps: number): HoopSim {
    const sim = new HoopSim(opts);
    let k = 0;
    for (let n = 0; n < steps; n++) {
      while (k < inputs.length && inputs[k]![0] === n) sim.apply(inputs[k++]!);
      sim.step();
    }
    return sim;
  }

  /** A short fingerprint of where everything is, for checking two runs match. */
  print(): string {
    const r = (v: number) => Math.round(v * 1000);
    return [this.n, ...this.ents.flatMap((e) => [r(e.x), r(e.y), r(e.z), e.st.fgm, e.st.fga]), r(this.ball.x), r(this.ball.y), r(this.ball.z), this.ball.state].join(",");
  }
}
