/**
 * What only the park shows (pack nba-street, scripts/athlete/anim/arcade_street.py): showing off with the ball while nobody presses him, a
 * word for the man he has just beaten, and what the six of them do when it is over. The three who won put their hands in the middle and walk
 * off proud; the three who lost walk off the other way. Only how it looks: the game has every man where it left him.
 */
import { roll } from "./finishes";

const SHOWING = ["o_beckon", "o_where", "o_yawn", "o_ankle", "o_sway"] as const;
/** The dribble he shows off with: a new one every few seconds, never the one he has just done. */
export function showOf(id: string, n: number): string {
  const at = Math.floor(n / 290 + roll("shows", id));
  return SHOWING[(Math.floor(roll("show", id) * SHOWING.length) + at * (roll("showway", id) < 0.5 ? 1 : 2)) % SHOWING.length]!;
}
/** Whether he shows off: he has stood there with it for a while (`still`, steps) and nobody is right up on him (`room`, feet; a man who guards
 *  him as usual stands a little over three away). `on`: he is doing it already, and only stops for somebody who really comes. */
export const showsOff = (still: number, room: number, on: boolean): boolean => still > 40 && room > (on ? 2.6 : 3.1);

/** Something to say to the man he has just scored over, now and then: only when the other is near enough to hear it. */
export function talkOf(id: string, n: number, away: number): string | null {
  if (away > 9 || roll("talk", n, id) > 0.7) return null;
  return roll("says", n, id) < 0.5 ? "e_yap" : "e_shoo";
}

/** The ones he goes on with over a run, waist up. */
export const SAID: ReadonlySet<string> = new Set(["e_yap", "e_shoo"]);

/**
 * The check up top: the man with the ball gives it to the man guarding him, who looks him over and gives it back. Two clips on one clock
 * (k_<name>_a and _b), and here, in their frames, when each lets go of it and when the other has it. `hip`: he has it in his right hand only.
 */
interface Pass {
  give: number;
  got: number;
  back: number;
  has: number;
  how: "bounce" | "hand" | "toss";
  hip?: readonly [number, number];
}
export const CHECKS: Readonly<Record<string, Pass>> = {
  bounce: { give: 8, got: 15, back: 28, has: 35, how: "bounce" },
  firm: { give: 9, got: 11, back: 30, has: 32, how: "hand" },
  word: { give: 8, got: 14, back: 31, has: 36, how: "toss", hip: [15, 27] },
  flip: { give: 8, got: 14, back: 28, has: 35, how: "toss", hip: [17, 29] },
  // (Never leaves his hands: the other one only puts a hand on it.)
  nod: { give: 99, got: 99, back: 99, has: 99, how: "hand" },
};
/** Frames in each clip, and how far apart the two stand (heights, hips to hips). */
export const CHECK_LONG = 42;
export const CHECK_GAP = 0.8;
/** With fewer steps than this for it, only the ones with little in them: the others would flicker by. */
export const CHECK_CALM = 56;
/** And with fewer than this only the nod: the ball stays with him (somebody tapped before they were up there). */
export const CHECK_SHORT = 24;
/**
 * Which one, by the step it began on: never the one before. `T`: how many steps there are for it. `leads`: the man guarding is ahead (behind his
 * back is for somebody who can afford it).
 */
export function checkOf(n: number, last: string, T = 84, leads = true): string {
  if (T < CHECK_SHORT) return "nod";
  const l = Object.keys(CHECKS).filter((x) => x !== last && (leads || x !== "flip") && (T >= CHECK_CALM || x === "nod" || x === "firm" || x === "bounce"));
  return l[Math.floor(roll("check", n) * l.length)]!;
}
type V3 = readonly [number, number, number];
const mix = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ease = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
/** Frames the man up top has at most to get the ball, wherever it was: just before he gives it away again. */
const COMES = 7.5;
/** One check going on. */
export class Check {
  /** Where in the clips they are (frames). */
  f = 0;
  private from: V3 | null = null;
  /** The ball was too far off to be reached for: he is thrown it. (Settled as they begin.) */
  private thrown: boolean | null = null;
  /** Whose it was last, and how much of it is in his right hand rather than his left. */
  private had = "a";
  private right = 0.5;
  private asked = 0;
  /** `at`: where the ball is as they begin (he may be in the middle of a bounce). */
  constructor(readonly a: number, readonly b: number, readonly id: string, readonly T: number, private readonly at: V3 | null = null) {}
  get over() {
    return this.f >= CHECK_LONG - 1e-6;
  }
  /** Handed over with their hands further apart than that takes: so many frames sooner and later, or it would be gone and there. */
  private more = 0;
  private get times(): Pass {
    const c = CHECKS[this.id]!;
    const m = this.more;
    return m ? { ...c, give: c.give - m, got: c.got + m, back: c.back - m, has: c.has + m } : c;
  }
  /** Who has it now: the man up top, the man guarding him, or nobody (it is on its way). */
  get who(): "a" | "b" | "" {
    const c = this.times;
    return this.f < c.give || this.f >= c.has ? "a" : this.f >= c.got && this.f < c.back ? "b" : "";
  }
  /** How far they are into it: 0 as they begin and as they end, 1 between. */
  get k() {
    return ease(this.f / 7) * ease((CHECK_LONG - this.f) / 5);
  }
  /** How much the man up top goes and gets it out of his dribble, 1 as they begin. */
  get picks() {
    return 1 - ease((this.f - 4) / 4);
  }
  /** Handed over, not thrown: 1 while all four hands are there, for a tall man and a short one to meet half way. */
  get meets() {
    const c = CHECKS[this.id]!;
    if (c.how !== "hand") return 0;
    const at = (a: number, b: number) => ease((this.f - a + 5) / 4) * (1 - ease((this.f - b - 1) / 4));
    return Math.max(at(c.give, c.got), at(c.back, c.has));
  }
  /** Frames a step. */
  private rate = 0;
  /**
   * He has tapped, and it is live in so many steps: whoever has it, the man up top ends with it in his hands and both of them down in their stance.
   * Not given yet, it stays with him; at the other man's, it comes straight back; on its way there, it turns round where it is. From here on the clips go on from `f`, over what is left.
   */
  hurry(steps: number) {
    if (this.rate) return;
    const c = this.times, home = c.has > CHECK_LONG ? 30 : c.has;
    if (this.f >= c.give && this.f < c.got) {
      this.f = c.back + (1 - (this.f - c.give) / (c.got - c.give)) * (c.has - c.back);
      this.from = null;
    } else this.f = this.f < c.give || this.f >= c.has ? Math.max(this.f, home) : Math.max(this.f, c.back);
    this.rate = (CHECK_LONG - this.f) / Math.max(1, steps);
  }
  on(dt: number) {
    this.f = Math.min(CHECK_LONG, this.f + dt * 60 * (this.rate || CHECK_LONG / this.T));
  }
  /** The ball's middle: on the palms of the man who has it, and between the two of them straight to where the other's hands are. `a`, `b`:
   *  where a ball would lie in each man's left and right hand. */
  ball(a: readonly [V3, V3], b: readonly [V3, V3], R: number): V3 {
    // (Settled before he lets go of it.)
    if (CHECKS[this.id]!.how === "hand" && this.f < 6) this.more = Math.max(0, Math.min(2.5, ((far(mix(...a, 0.5), mix(...b, 0.5)) / 1.1) * (CHECK_LONG / this.T) - 2) / 2));
    const c = this.times;
    const has = this.who;
    const f = this.f;
    if (has) {
      const [l, r] = has === "a" ? a : b;
      const hip = has === "b" && c.hip && f >= c.hip[0] && f < c.hip[1];
      const last = this.from ?? this.at ?? mix(l, r, 0.5);
      // (Between his two hands once they are on it; until then, or with one of them gone, in the nearer.)
      const wide = far(l, r) > R * 3.1;
      const to = hip ? 1 : wide ? (far(last, r) < far(last, l) ? 1 : 0) : 0.5;
      const most = this.had === has ? (f - this.asked) * 0.17 : 1;
      this.right += Math.max(-most, Math.min(most, to - this.right));
      this.had = has;
      this.asked = f;
      const in_ = mix(l, r, this.right);
      if (!this.at || f >= COMES) return (this.from = in_);
      const d = far(this.at, in_);
      this.thrown ??= d >= 4;
      if (!this.thrown) return (this.from = mix(this.at, in_, ease(f / 6)));
      // (From further off he is thrown it, and it takes as long as it can.)
      const u = f / COMES;
      const [x, y, z] = mix(this.at, in_, u);
      return (this.from = [x, y + Math.min(2.5, d * 0.12) * 4 * u * (1 - u), z]);
    }
    const back = f >= c.back;
    const [t0, t1] = back ? [c.back, c.has] : [c.give, c.got];
    const u = Math.max(0, Math.min(1, (f - t0) / (t1 - t0)));
    const to = mix(...(back ? a : b), 0.5);
    const from = this.from ?? mix(...(back ? b : a), 0.5);
    const at = mix(from, to, u);
    if (c.how === "hand") return at;
    if (c.how === "toss") return [at[0], at[1] + (back ? 0.25 : 0.7) * 4 * u * (1 - u), at[2]];
    const F = 0.55;
    const y = u < F ? from[1] + (R - from[1]) * (u / F) ** 1.25 : R + (to[1] - R) * (1 - (1 - (u - F) / (1 - F)) ** 1.5);
    return [at[0], Math.max(R, y), at[2]];
  }
}
/**
 * With the court rules it is one pass, across the space between them (rules.ts APART): the man guarding has it, passes, and the man up top takes
 * it in two hands. Three ways: off the floor, from the chest, a lazy flip. `from`/`to`: whose clip each one plays, and the frame of it in which
 * he lets go / has it; `shows`: the frame of his with both hands out in front, which he holds until it comes; `flies`: steps of a sixtieth it is
 * in the air.
 */
export const PASSES: Readonly<Record<string, { how: "bounce" | "hand" | "toss"; from: string; rel: number; to: string; take: number; shows: number; flies: number }>> = {
  across_bounce: { how: "bounce", from: "k_bounce_a", rel: 8, to: "k_bounce_b", take: 15, shows: 10, flies: 33 },
  across_chest: { how: "hand", from: "k_firm_a", rel: 9, to: "k_firm_b", take: 11, shows: 8, flies: 24 },
  across_flip: { how: "toss", from: "k_word_a", rel: 8, to: "k_bounce_b", take: 15, shows: 10, flies: 28 },
};
/** Which one, by the step it began on: never the one before. */
export function passOf(n: number, last: string): string {
  const l = Object.keys(PASSES).filter((x) => x !== last);
  return l[Math.floor(roll("across", n) * l.length)]!;
}
/** The step of the whole exchange the man up top has it (rules.ts APART, which a test holds it to). */
export const PASS_AT = { got: 48, of: 128 } as const;
/** One such pass going on; `f` and `T` are steps of the game. `a`: the man up top, who gets it; `b`: the one who passes. */
export class Across {
  f = 0;
  private go: number;
  private got: number;
  private from: V3 | null = null;
  private let_: V3 | null = null;
  constructor(readonly a: number, readonly b: number, readonly id: string, public T: number, private readonly at: V3 | null = null) {
    this.go = (T * (PASS_AT.got - PASSES[id]!.flies)) / PASS_AT.of;
    this.got = (T * PASS_AT.got) / PASS_AT.of;
  }
  get over() {
    return this.f >= this.T - 1e-6;
  }
  get who(): "a" | "b" | "" {
    return this.f < this.go ? "b" : this.f >= this.got ? "a" : "";
  }
  get k() {
    return ease(this.f / 7) * ease((this.T - this.f) / 5);
  }
  /** How much the passer goes and gets it out of his dribble. */
  get picks() {
    return this.f < this.go ? 1 - ease((this.f - 2) / 6) : 0;
  }
  get meets() {
    return 0;
  }
  /** The passer is through with it: from here his legs are his own, to walk up with. */
  get passed() {
    return this.f >= this.go + (this.T * 9) / PASS_AT.of;
  }
  /** How long each clip takes from its start (seconds), so that he lets go, or has it, on the step he should. `n`: frames in the clips. */
  clip(w: "a" | "b"): { id: string; secs: number; at: number } {
    const p = PASSES[this.id]!;
    // (The one who gets it has his hands out already and all but holds them there.)
    const [id, frame, from, step] = w === "b" ? [p.from, p.rel, 0, this.go] : [p.to, p.take, p.shows, this.got];
    const secs = (Math.max(1, step) / 60) * (CHECK_LONG / Math.max(1, frame - from));
    return { id, secs, at: Math.min(0.98, from / CHECK_LONG + this.f / 60 / secs) };
  }
  hurry(steps: number) {
    const left = Math.max(4, steps);
    this.T = this.f + left;
    this.go = Math.min(this.go, this.f + 1);
    this.got = Math.min(this.got, this.f + Math.max(3, left - 2));
  }
  on(dt: number) {
    this.f = Math.min(this.T, this.f + dt * 60);
  }
  ball(a: readonly [V3, V3], b: readonly [V3, V3], R: number): V3 {
    const held = ([l, r]: readonly [V3, V3], last: V3): V3 => (far(l, r) > R * 3.1 ? (far(last, r) < far(last, l) ? r : l) : mix(l, r, 0.5));
    if (this.f < this.go) {
      const in_ = held(b, this.from ?? this.at ?? mix(...b, 0.5));
      const u = ease(this.f / Math.min(6, this.go));
      return (this.from = this.at ? mix(this.at, in_, u) : in_);
    }
    const to = mix(...a, 0.5);
    if (this.f >= this.got) return held(a, to);
    const from = (this.let_ ??= this.from ?? mix(...b, 0.5));
    const u = (this.f - this.go) / Math.max(1e-6, this.got - this.go);
    const at = mix(from, to, u);
    const how = PASSES[this.id]!.how;
    if (how === "hand") return [at[0], at[1] + 0.35 * 4 * u * (1 - u), at[2]];
    if (how === "toss") return [at[0], at[1] + 1.7 * 4 * u * (1 - u), at[2]];
    const F = 0.6;
    const y = u < F ? from[1] + (R - from[1]) * (u / F) ** 1.25 : R + (to[1] - R) * (1 - (1 - (u - F) / (1 - F)) ** 1.5);
    return [at[0], Math.max(R, y), at[2]];
  }
}
/** How far each of the two is drawn from his spot (`p` up top, `q` guarding him: scene feet) so they stand `gap` apart and across the picture. */
export function standAcross(p: readonly [number, number], q: readonly [number, number], gap: number, way: 1 | -1): readonly [readonly [number, number], readonly [number, number]] {
  const [mx, mz] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const a = Math.atan2(q[0] - p[0], q[1] - p[1]) + way * 0.95;
  const [ux, uz] = [(Math.sin(a) * gap) / 2, (Math.cos(a) * gap) / 2];
  return [[mx - ux - p[0], mz - uz - p[1]], [mx + ux - q[0], mz + uz - q[1]]];
}
/** Back up top after a basket: his team scored it, or it went in on them. Not all of them make something of it. */
export function wayBack(scored: boolean, id: string, n: number): string {
  const u = roll("back", id, n);
  return scored ? (u < 0.6 ? "strut" : u < 0.75 ? "arms" : "") : u < 0.6 ? "gutted" : u < 0.7 ? "hands" : "";
}

export interface Off {
  /** Where the game has him (scene, feet), how tall he is, and whether he is down on his feet. */
  x: number;
  z: number;
  tall: number;
  free: boolean;
  won: boolean;
  id: string;
}
export interface Drawn {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number | null;
  gait: string;
}
/** Hips from the middle of the three, in heights: their right hands meet there. */
const RING = 0.5;
/** As far to the side, and to this end and the other, as anybody walks (scene feet; the basket is at the low end). */
const WIDE = 20;
const LOW = 13;
const HIGH = 36;
const WALK = 4.6;
/** How far the others keep from the middle of the three (feet). */
const ROOM = 8;
const HURRY = 8;
/** Nobody waits longer than this for the last of the three, or for a man to come down (seconds). */
const MOST = 1.6;

const near = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export class WalkOff {
  private t = 0;
  private readonly at: Drawn[];
  private readonly set: number[] = [];
  /** When their hands went in, and when they were done. */
  private stacked = -1;
  private mid: [number, number] | null = null;
  constructor(private readonly men: readonly Pick<Off, "id" | "won">[], private readonly secs: number, private readonly stack: (i: number) => void) {
    this.at = men.map(() => ({ x: 0, z: 0, vx: 0, vz: 0, yaw: null, gait: "" }));
  }
  /** Once a frame: how far each is drawn from where the game has him, how fast he is going there, which way he faces, and how he walks. */
  step(men: readonly Off[], dt: number): readonly Drawn[] {
    this.t += dt;
    const won = men.flatMap((m, i) => (m.won ? [i] : []));
    this.mid ??= this.middle(men, won);
    const [mx, mz] = this.mid;
    // (Round the middle in the order they are standing in already, so nobody walks through anybody.)
    if (!this.set.length) {
      const by = won.map((i) => ({ i, a: Math.atan2(men[i]!.x - mx, men[i]!.z - mz) })).sort((a, b) => a.a - b.a);
      const first = by.reduce((s, b, k) => s + near(b.a, (by[0]?.a ?? 0) + (k * 2 * Math.PI) / by.length), 0) / Math.max(1, by.length);
      by.forEach((b, k) => (this.set[b.i] = by[0]!.a + first + (k * 2 * Math.PI) / by.length));
    }
    const done = this.stacked >= 0 && this.t > this.stacked + this.secs;
    let ready = won.length > 0;
    men.forEach((m, i) => {
      const d = this.at[i]!;
      const [x, z] = [m.x + d.x, m.z + d.z];
      let to: [number, number] | null = null;
      let pace = WALK;
      d.gait = "";
      if (m.won && !done) {
        const a = this.set[i]!;
        to = [mx + Math.sin(a) * RING * m.tall, mz + Math.cos(a) * RING * m.tall];
        pace = HURRY;
      } else if (m.won) {
        // Out the way he is facing the camera, each a little further to his own side.
        const a = this.set[i]!;
        to = [Math.max(-WIDE, Math.min(WIDE, mx + Math.sin(a) * 9)), HIGH];
        d.gait = roll("won", m.id) < 0.55 ? "strut" : "arms";
      } else if (this.t > 0.5 + roll("goes", m.id) * 0.7) {
        // (Off to the side of the winners he is on, and never through the middle of them.)
        const side = m.x < mx ? -1 : 1;
        to = [side * WIDE, Math.min(HIGH, m.z + 5)];
        // (Next to each other they don't take it the same way.)
        d.gait = (men.slice(0, i).filter((o) => !o.won).length + (roll("lost", men[0]!.id) < 0.5 ? 0 : 1)) % 2 ? "gutted" : "hands";
      }
      // (Still coming down from the basket that won it: he lands as he is, and only then turns to the others.)
      const lands = !m.free && this.t < MOST && this.stacked < 0;
      if (lands) to = null;
      const [dx, dz] = to ? [to[0] - x, to[1] - z] : [0, 0];
      const far = Math.hypot(dx, dz);
      const v = to ? Math.min(pace, far * 3.2) : 0;
      let [wx, wz] = far > 0.05 ? [(dx / far) * v, (dz / far) * v] : [0, 0];
      if (to && !m.won) {
        const [ox, oz] = [x - mx, z - mz];
        const r = Math.max(0.5, Math.hypot(ox, oz));
        const push = Math.max(0, 1 - r / ROOM) * 9;
        wx += (ox / r) * push;
        wz += (oz / r) * push;
      }
      const [ax, az] = [wx - d.vx, wz - d.vz];
      const a = Math.hypot(ax, az);
      const k = a > 0 ? Math.min(1, ((m.won && !done ? 26 : 12) * dt) / a) : 0;
      d.vx += ax * k;
      d.vz += az * k;
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      if (lands) d.yaw = null;
      else if (m.won && !done && far < 2.2) d.yaw = Math.atan2(mx - x, mz - z);
      else if (Math.hypot(d.vx, d.vz) > 0.8) d.yaw = Math.atan2(d.vx, d.vz);
      if (m.won && (far > 0.35 || (!m.free && this.stacked < 0))) ready = false;
    });
    if (this.stacked < 0 && won.length && (ready || this.t > MOST + 2)) {
      this.stacked = this.t;
      if (ready) won.forEach(this.stack);
      else this.stacked = this.t - this.secs;
    }
    return this.at;
  }
  /** Between the three of them, on the floor and away from the post. */
  private middle(men: readonly Off[], won: readonly number[]): [number, number] {
    const n = Math.max(1, won.length);
    const x = won.reduce((s, i) => s + men[i]!.x, 0) / n;
    const z = won.reduce((s, i) => s + men[i]!.z, 0) / n;
    return [Math.max(4 - WIDE, Math.min(WIDE - 4, x)), Math.max(LOW, Math.min(HIGH - 8, z))];
  }
}
