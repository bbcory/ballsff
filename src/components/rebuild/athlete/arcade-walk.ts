/**
 * How an arcade player gets about (docs/arcade-style.md, "Movement"). No recordings: a handful of authored strides (walk,
 * jog, run, sprint, back, sideways, with and without the ball), all in step with each other, mixed by how fast and which way he
 * is going, and big poses thrown over them when he digs in, cuts or takes off. Those ride on springs: they go a little too far
 * and come back.
 *
 * It stands in for the library of recordings (match.ts) in athlete.ts. Lengths are heights, times are seconds.
 */
import { BONES } from "./athlete-data";
import { ARCADE } from "./arcade-moves-data";
import { likeOf, packClip } from "./packs";

const NB = BONES.length;
const POSE = NB * 4 + 5;
const H = NB * 4;
const THIGH = BONES.indexOf("thighp");
const CLAV = [BONES.indexOf("clavp"), BONES.indexOf("clavn")] as const;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
const wrap = (x: number) => ((x % 1) + 1) % 1;

export interface Go {
  dt: number;
  /** Speed to his left and forward, and how that is changing. */
  vl: number;
  vf: number;
  al: number;
  af: number;
  low: boolean;
  ball: boolean;
  snap: boolean;
  /** The hand the ball is in or going to (1 right, −1 left), and the one it is safer in. */
  hand: number;
  safe: number;
  /** Which of the standing dribbles he does when he has the ball and goes nowhere. */
  handle: string;
  /** Down on defense: how he sits in it, and how he slides. */
  guard?: string;
  slide?: string;
  /** How he stands when he isn't going anywhere, and where in that he is. */
  stand: string;
  clock: number;
  seed: number;
  /** How far he still has to turn (radians). */
  turn?: number;
  /** Whose way of running he has (GAITS); none = the core's. */
  gait?: string;
}
export type Add = (out: Float32Array, id: string, u: number, w: number, mirror: boolean) => void;

/** The strides forward, by speed. */
const AHEAD = ["walk", "jog", "run", "sprint"] as const;
const SPEED = AHEAD.map((k) => ARCADE[`a_${k}`]!.v[1]);
/** A move from the core, or from a pack; the core one it is like while that is on its way. */
const clip = (id: string): { n: number; b?: number; v?: readonly [number, number] } => packClip(id, "nba") ?? ARCADE[id] ?? ARCADE[likeOf(id, "nba")]!;
const secs = (id: string) => clip(id).n / 30;
/** Seconds a bounce takes on the spot (arcade_handle.py). */
const BOUNCE = 0.6;
/** The other ways to run (pack nba-runs, scripts/athlete/anim/arcade_runs.py), and which speeds each has. The rest is the core's. */
export const GAITS: Readonly<Record<string, readonly string[]>> = {
  big: ["walk", "jog", "run"],
  glide: ["walk", "jog", "run"],
  pump: ["jog", "run"],
  loose: ["walk", "jog", "run"],
  prowl: ["jog", "run"],
  tired: ["walk", "jog"],
  // For a reason: getting back with an eye on the ball over one shoulder, and up the sideline with a hand up for it.
  // (Drawn to his left. "back-" is to his right: the same turned over.)
  back: ["jog", "run", "sprint"],
  lane: ["jog", "run", "sprint"],
  // Walking off a park court (pack nba-street): two ways when he has won, two when he hasn't. (Two of them for the way back up top after a basket, too.)
  strut: ["walk", "jog"],
  arms: ["walk"],
  gutted: ["walk", "jog"],
  hands: ["walk"],
};
/** A weight on a spring. */
class Spring {
  x = 0;
  private v = 0;
  to(t: number, dt: number, w: number, z: number) {
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.v += (w * w * (t - this.x) - 2 * z * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  set(x: number) {
    this.x = x;
    this.v = 0;
  }
}

const _o = new Float32Array(POSE);

export class ArcadeWalk {
  readonly pose = new Float32Array(POSE);
  /** Where in the stride he is: his right foot lands at 0, his left at a half. */
  private u: number;
  /** How many bounces so far, for loops of more than one. */
  private beats = 0;
  private vl = 0;
  private vf = 0;
  /** How low he is (a defender), and how much he has the ball. */
  private round = 0;
  /** How he runs, how he ran before that, and how far he has come over. */
  private gait = "";
  private gaitWas = "";
  private gaitK = 1;
  /** How he slides, how he slid before that, how far he has come over, and how much of it is to his right (0 to 1). */
  private slides = "";
  private slidWas = "";
  private slideK = 1;
  private rightward = 0;
  private low = 0;
  private ball = 0;
  /** The hand he is dribbling with, and how much of him has come over to it (0 left … 1 right). */
  private side = 1;
  private over = 1;
  private unsafe = 0;
  /** A crossover he does by himself: how far through it he is (−1 = none). */
  private cross = -1;
  /** He has only just got it: it stays in his hand until he next pushes it down. */
  private fresh = true;
  private code = 0;
  private stood = "";
  private stoodWas = "";
  private stoodK = 1;
  private stop = new Spring();
  private cut = new Spring();
  private go = new Spring();
  private stopFlip = false;
  private goFlip = false;

  constructor(
    seed: number,
    private readonly add: Add,
  ) {
    this.u = seed % 1;
  }
  /** Where the ball is, the way the recordings say it: 0 none, ±2000 in that hand, ±1…999 = that far on its way to it. */
  get ballCode() {
    return this.code;
  }

  step(g: Go): Float32Array {
    const { dt } = g;
    const ease = (r: number) => (g.snap ? 1 : 1 - Math.exp(-r * dt));
    this.vl += (g.vl - this.vl) * ease(16);
    this.vf += (g.vf - this.vf) * ease(16);
    this.low += ((g.low ? 1 : 0) - this.low) * ease(9);
    this.ball += ((g.ball ? 1 : 0) - this.ball) * ease(14);
    this.round += (clamp((Math.abs(g.turn ?? 0) - 0.06) / 0.4, 0, 1) - this.round) * ease(18);
    const { vl, vf } = this;
    const v = Math.hypot(vl, vf);
    // Steps get shorter as he slows, not slower.
    // (Not two men in the post: every shove is a whole one, or it can't be seen.)
    const leans = !g.ball && !!g.guard?.startsWith("ps_lean");
    const amp = leans || (g.ball && g.handle === "ps_set") ? smooth(clamp(v / 0.2, 0, 1)) : Math.sqrt(clamp(v / 0.7, 0, 1));
    const [dl, df] = v > 0.02 ? [vl / v, vf / v] : [0, 1];

    // ── which strides ──
    let i = 0;
    while (i < 2 && v > SPEED[i + 1]!) i++;
    const f = clamp((v - SPEED[i]!) / (SPEED[i + 1]! - SPEED[i]!), 0, 1);
    // (By how much ground each covers in one go, or going across the floor at an angle his feet would point somewhere else than he goes.)
    const span = (id: string, k: 0 | 1) => secs(id) * Math.abs(clip(id).v?.[k] ?? 1);
    const across = Math.abs(dl) / (span("a_side", 0) * (1 - this.low) + span("g_side", 0) * this.low);
    const along = Math.abs(df) / (df < 0 ? span(leans ? "ps_ride" : "a_back", 1) : span(`a_${AHEAD[i]!}`, 1) * (1 - f) + span(`a_${AHEAD[i + 1]!}`, 1) * f);
    const side = across / (across + along);
    const back = df < 0 ? 1 - side : 0;
    const ahead = df < 0 ? 0 : 1 - side;
    const mix: [string, number, boolean][] = [];
    if ((g.gait ?? "") !== this.gait) [this.gaitWas, this.gait, this.gaitK] = [this.gait, g.gait ?? "", g.snap ? 1 : 0];
    // (An arm going up for the ball, or a look back, is quicker than a change of stride.)
    this.gaitK = Math.min(1, this.gaitK + dt * (/^(back|lane)/.test(this.gait + this.gaitWas) ? 2.8 : 1.5));
    const turned = smooth(this.gaitK);
    const put = (id: string, w: number, flip = false) => void (w > 0.004 && mix.push([id, w, flip]));
    const B = this.ball;
    const hand = (id: string, w: number, right = id) => {
      // The same stride with the ball in either hand.
      put(id, w * this.over);
      put(right, w * (1 - this.over), true);
    };
    for (const [k, w] of [[AHEAD[i]!, 1 - f], [AHEAD[i + 1]!, f]] as const) {
      const way = (gait: string, q: number) => {
        const over = gait.endsWith("-");
        const own = over ? gait.slice(0, -1) : gait;
        const x = ahead * w * (1 - B) * q;
        if (!GAITS[own]?.includes(k)) put(`a_${k}`, x);
        else put(`r_${own}_${k}`, x, over);
      };
      way(this.gait, turned);
      if (turned < 1) way(this.gaitWas, 1 - turned);
      hand(`b_${k}`, ahead * w * B);
    }
    // (Two big men back to chest: the one shoves, the other gives. "-": the other way round.)
    put(leans ? "ps_ride" : "a_back", back * (1 - B), leans && g.guard!.endsWith("-"));
    hand(g.handle === "ps_set" ? "ps_back" : "b_back", back * B);
    // (Turning back the other way, or sliding another way, he goes over to it: his hips would drop from one to the other in a frame.)
    const to = vl < 0 ? 1 : 0;
    this.rightward = g.snap || side < 0.02 ? to : clamp(to, this.rightward - dt / 0.12, this.rightward + dt / 0.12);
    const slide = g.slide ?? "g_side";
    if (slide !== this.slides) [this.slidWas, this.slides, this.slideK] = [this.slides, slide, g.snap || !this.slides ? 1 : 0];
    this.slideK = Math.min(1, this.slideK + dt * 4);
    const slid = smooth(this.slideK);
    for (const [right, r] of [[true, this.rightward], [false, 1 - this.rightward]] as const) {
      put("a_side", side * (1 - B) * (1 - this.low) * r, right);
      put(slide, side * (1 - B) * this.low * slid * r, right);
      if (slid < 1) put(this.slidWas, side * (1 - B) * this.low * (1 - slid) * r, right);
      if (B > 0.004) {
        put(right ? "b_away" : "b_side", side * B * this.over * r);
        put(right ? "b_side" : "b_away", side * B * (1 - this.over) * r, true);
      }
    }

    // ── on through the stride: as fast as covers his ground ──
    let long = 0;
    for (const [id, w, flip] of mix) {
      const [l, a] = clip(id).v ?? [0, 0];
      long += w * secs(id) * (l * (flip ? -dl : dl) + a * df);
    }
    const still = 1 / BOUNCE;
    let beat = clamp(v / Math.max(0.2, long * amp), 0.75, 3.6);
    if (v < 0.03) beat = still;
    else if (B > 0) beat += (still - beat) * B * (1 - amp);
    // (Turning, he picks his feet up and puts them down again: nobody spins on the soles of his shoes.)
    if (B < 0.5 || amp > 0.5) beat += (Math.max(beat, 3.4) - beat) * this.round * (1 - 0.6 * amp);
    const was = this.u;
    this.u = wrap(was + dt * beat);
    if (this.u < was) this.beats = (this.beats + 1) % 12;

    // ── put together ──
    const P = this.pose;
    P.fill(0);
    for (const [id, w, flip] of mix) this.add(P, id, this.u, w * amp, flip);
    const [pp, pn] = [P[H + 3]!, P[H + 4]!];
    if (amp < 1) {
      const id = g.ball ? g.handle : g.low ? (g.guard ?? "guard") : g.stand;
      if (id !== this.stood) {
        this.stoodWas = this.stoodK > 0.5 ? this.stood : this.stoodWas;
        this.stood = id;
        this.stoodK = this.stoodWas && !g.snap ? 0 : 1;
      }
      this.stoodK = Math.min(1, this.stoodK + dt * 3.4);
      const m = smooth(this.stoodK);
      const at = (of: string, w: number) => {
        const flip = of.endsWith("-"), x = flip ? of.slice(0, -1) : of;
        if (w < 0.004) return;
        const beats = Math.round(secs(x) / BOUNCE);
        if (clip(x).b !== undefined) {
          // (Loops of a few bounces, all in time with his stride. In his left hand it is half a bounce on.)
          this.add(P, x, (this.beats + this.u) / beats, w * this.over, false);
          this.add(P, x, (this.beats + this.u + 0.5) / beats - 0.5, w * (1 - this.over), true);
        } else this.add(P, x, g.clock / secs(x) + g.seed, w, flip);
      };
      at(id, (1 - amp) * m);
      at(this.stoodWas, (1 - amp) * (1 - m));
    } else [this.stood, this.stoodWas, this.stoodK] = ["", "", 1];
    this.even(P);
    // (Feet are down when the stride has them down, however short it is.)
    if (amp > 0.35) [P[H + 3], P[H + 4]] = [pp / amp, pn / amp];
    // (Turning, cutting or pulling up, his body leaves a foot behind sooner: it is down for less of each step, but it is down.)
    const hurry = Math.min(1, Math.max(this.round, 0.6 * Math.abs(this.cut.x), 0.6 * this.stop.x));
    if (hurry > 0.3) {
      const down = 0.5 - 0.28 * hurry;
      if (wrap(this.u - 0.02) > down) P[H + 4] = 0;
      if (wrap(this.u - 0.52) > down) P[H + 3] = 0;
    }

    // ── digging in, cutting, taking off ──
    const free = g.snap ? 0 : 1;
    const stop = free * clamp((-g.af - 2) / 7, 0, 1) * smooth((vf - 0.35) / 0.8);
    const cut = free * clamp((Math.abs(g.al) - 2) / 8, 0, 1) * Math.sign(g.al) * smooth((v + Math.abs(g.al) * 0.05 - 0.3) / 0.8);
    const off = free * clamp((g.af - 3) / 7, 0, 1) * (1 - smooth((vf - 1.2) / 1.2)) * smooth((vf + 0.3) / 0.5);
    const foot = this.u < 0.25 || this.u > 0.75;
    if (this.stop.x < 0.06) this.stopFlip = !foot;
    if (this.go.x < 0.06) this.goFlip = foot;
    if (g.snap) for (const s of [this.stop, this.cut, this.go]) s.set(0);
    // In fast, out slow.
    const s = clamp(this.stop.to(stop, dt, stop > this.stop.x ? 26 : 11, 0.62), 0, 1.08);
    const c = clamp(this.cut.to(cut, dt, Math.abs(cut) > Math.abs(this.cut.x) ? 24 : 12, 0.62), -1.08, 1.08);
    const t = clamp(this.go.to(off, dt, off > this.go.x ? 24 : 12, 0.7), 0, 1);
    // (Going fast, his feet have to keep up with him: less of it below the waist.)
    const legs = 1 - 0.5 * smooth((v - 0.8) / 1.4);
    this.lay("a_go", t * 0.8, this.goFlip, g, legs);
    this.lay("a_stop", s * 0.9, this.stopFlip, g, legs * 0.1);
    this.lay("a_cut", Math.abs(c) * 0.85, c < 0, g, legs * 0.25);

    this.bounce(g, was);
    return P;
  }

  /** One held pose over what he is doing: his legs and back first, his arms unless they are busy. */
  private lay(id: string, k: number, flip: boolean, g: Go, legs: number) {
    if (k < 0.01) return;
    _o.fill(0);
    this.add(_o, id, 0, 1, flip);
    const P = this.pose;
    for (let b = 0; b < NB; b++) {
      let w = k;
      if (b >= CLAV[0] && b < THIGH) {
        const s = b < CLAV[1] ? -1 : 1;
        w *= g.ball && s === this.side ? 0 : g.low ? 0.3 : g.ball ? 0.5 : 1;
      } else if (b >= THIGH) w *= 0.85 * legs;
      const o = b * 4;
      let dot = 0;
      for (let q = 0; q < 4; q++) dot += P[o + q]! * _o[o + q]!;
      for (let q = 0; q < 4; q++) P[o + q] = P[o + q]! * (1 - w) + _o[o + q]! * (dot < 0 ? -w : w);
    }
    for (let q = 0; q < 3; q++) P[H + q] = P[H + q]! * (1 - k * legs) + _o[H + q]! * k * legs;
    this.even(P);
  }
  private even(P: Float32Array) {
    for (let o = 0; o < H; o += 4) {
      const l = Math.hypot(P[o]!, P[o + 1]!, P[o + 2]!, P[o + 3]!) || 1;
      for (let q = 0; q < 4; q++) P[o + q] = P[o + q]! / l;
    }
  }

  /** Where the ball is, and whose hand it goes to next. */
  private bounce(g: Go, was: number) {
    const { dt } = g;
    if (!g.ball) {
      this.code = 0;
      this.fresh = true;
      this.cross = -1;
      this.side = g.hand;
      this.over = g.hand > 0 ? 1 : 0;
      return;
    }
    if (this.cross < 0 && g.hand !== this.side) {
      // A move of his own (or the catch) left it in the other hand.
      this.side = g.hand;
      this.fresh = true;
    }
    // He pushes it down at `a`, it hits the floor at `f`, his hand has it again at `b`.
    const at = this.side > 0 ? this.u : wrap(this.u + 0.5);
    const from = this.side > 0 ? was : wrap(was + 0.5);
    const run = smooth((Math.hypot(this.vl, this.vf) - 0.4) / 1.6);
    const [a, d, b] = [0.12 * (1 - run), 0.42 - 0.05 * run, 0.72];
    const pushed = wrap(at - a) < wrap(from - a);
    this.unsafe = g.safe !== this.side ? this.unsafe + dt : 0;
    if (this.cross >= 0) {
      this.cross += dt / 0.36;
      if (this.cross >= 1) {
        this.cross = -1;
        this.fresh = true;
      }
    } else if (pushed) {
      if (this.unsafe > 0.2 && !this.fresh) {
        this.side = -this.side;
        this.cross = 0;
        this.unsafe = -0.5;
      }
      this.fresh = false;
    }
    this.over = clamp(this.over + clamp((this.side > 0 ? 1 : 0) - this.over, -dt / 0.24, dt / 0.24), 0, 1);
    if (g.snap) this.over = this.side > 0 ? 1 : 0;
    const x = wrap(at - a);
    const [toFloor, toHand] = [d - a, b - a];
    const u = this.cross >= 0 ? this.cross : this.fresh || x >= toHand ? -1 : x < toFloor ? (0.46 * x) / toFloor : 0.46 + (0.54 * (x - toFloor)) / (toHand - toFloor);
    this.code = this.side * (u < 0 ? 2000 : clamp(Math.round(u * 1000), 1, 999));
  }
}
