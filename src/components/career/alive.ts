/**
 * Your own player where he just stands (the career's home screen, his page): he lives there. His feet stay where they are; his weight goes from one leg to
 * the other, one sees him breathe, his arms hang and follow; and every 8 to 15 seconds he does one small thing. Arcade look only, and only for whoever asks
 * (`lives` in player3d-view.ts): everybody else stands as he always did.
 *
 *   const alive = new Alive(ath, { ball: true });
 *   ath.move(…); ath.finish(…); standTall(ath, alive.tall); alive.frame(dt);      // once a picture, after everything else that puts him in his pose
 */
import * as THREE from "three";
import { type AnyMove, type Athlete, BI } from "@/components/rebuild/athlete/athlete";
import type { Features, Mood } from "@/components/rebuild/athlete/mood";
import type { AfterGame } from "./after-game";
import { has, want } from "@/components/rebuild/athlete/packs";
import { type Feeling, HIMSELF } from "./how-he-feels";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const [_a, _b, _c, _d, _x, _y] = [V(), V(), V(), V(), V(), V()];
const [_q, _q2, _q3] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const _e = new THREE.Euler();
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (u: number) => ((u = clamp(u, 0, 1)), u * u * (3 - 2 * u));
/** Up in the first `a` of it, down in the last `b`. */
const held = (u: number, a: number, b: number) => ease(u / a) * ease((1 - u) / b);
const turn = Math.PI * 2;

type Way = { finger: readonly [number, number, number]; palm: readonly [number, number, number]; k?: number } | null;
/** What a small thing asks of him, on top of how he stands. Everything 0: nothing. Radians; places in heights, in his own space (+x his left, +z before him). */
interface Ask {
  head: [down: number, left: number, tip: number];
  chest: [down: number, left: number, tip: number];
  /** Shoulders up and forward: his left, his right. */
  up: [number, number];
  fore: [number, number];
  /** Where each wrist goes, and how much. */
  hand: [THREE.Vector3, THREE.Vector3];
  k: [number, number];
  /** Which way its fingers point (and its palm), as far as it has gone there; nothing: as they hang. */
  way: [Way, Way];
  /** Each hand turned about its arm, and bent at the wrist. */
  roll: [number, number];
  wrist: [number, number];
  /** Hips down (heights); a heel off the floor, and that foot turned on its ball. */
  dip: number;
  heel: [number, number];
  swing: [number, number];
}
const nothing = (): Ask => ({ head: [0, 0, 0], chest: [0, 0, 0], up: [0, 0], fore: [0, 0], hand: [V(), V()], k: [0, 0], way: [null, null], roll: [0, 0], wrist: [0, 0], dip: 0, heel: [0, 0], swing: [0, 0] });

/** `s`: the side he does it with, 0 his left. `w`: 1 for his left, −1 for his right. */
type Act = { T: number; side?: 0 | 1; pack?: string; ball?: true; at?: (u: number, a: Ask, s: 0 | 1, w: 1 | -1) => void };
export const ACTS: Record<string, Act> = {
  /** Shoulders up, back and down, twice. */
  shoulders: { T: 2.9, at: (u, a) => {
    const k = held(u, 0.12, 0.16), t = u * turn * 2;
    a.up = [k * (0.5 - 0.5 * Math.cos(t)) * 0.2, k * (0.5 - 0.5 * Math.cos(t)) * 0.2];
    a.fore = [k * Math.sin(t) * 0.16, k * Math.sin(t) * 0.16];
    a.chest[0] = -k * 0.05 * (1 - Math.cos(t));
    a.head[0] = k * 0.07 * Math.sin(t);
  } },
  /** Both hands up before him, looks at them, turns them over. */
  hands: { T: 4, at: (u, a) => {
    const k = held(u, 0.2, 0.22), over = ease((u - 0.36) / 0.14) - ease((u - 0.66) / 0.14);
    a.hand[0].set(0.105, 0.665, 0.15);
    a.hand[1].set(-0.105, 0.665, 0.15);
    a.k = [k, k];
    // (Palms up, then their backs.)
    const c = Math.cos(over * Math.PI), z = Math.sin(over * Math.PI);
    a.way = [{ finger: [-0.45, 0.35, 0.85], palm: [z * 0.9, c, -0.4] }, { finger: [0.45, 0.35, 0.85], palm: [-z * 0.9, c, -0.4] }];
    a.head = [k * 0.4, k * 0.12 * Math.sin(u * turn), 0];
    a.chest[0] = k * 0.06;
  } },
  /** Pulls his jersey straight: takes it at the hem, twice down. */
  jersey: { T: 2.7, at: (u, a) => {
    const k = held(u, 0.24, 0.26), pull = Math.max(0, Math.sin(clamp((u - 0.26) / 0.46, 0, 1) * turn * 1.5));
    a.hand[0].set(0.135, 0.612 - 0.022 * pull, 0.075);
    a.hand[1].set(-0.135, 0.612 - 0.022 * pull, 0.075);
    a.k = [k, k];
    a.way = [{ finger: [-0.5, -0.8, 0.25], palm: [-0.8, 0.2, -0.5] }, { finger: [0.5, -0.8, 0.25], palm: [0.8, 0.2, -0.5] }];
    a.head[0] = k * 0.36;
    a.up = [-0.05 * pull, -0.05 * pull];
    a.chest[0] = 0.05 * k;
  } },
  /** One arm shaken loose. */
  shake: { T: 2.3, at: (u, a, s, w) => {
    const k = held(u, 0.16, 0.3), f = Math.sin(u * 2.3 * turn * 4.6);
    a.hand[s].set(w * (0.2 + 0.012 * f), 0.515, 0.075 + 0.014 * f);
    a.k[s] = k;
    a.roll[s] = k * 0.55 * f;
    a.wrist[s] = k * 0.4 * f;
    a.up[s] = k * 0.03 * f;
    a.head = [k * 0.13, k * w * 0.26, 0];
    a.chest[2] = -k * w * 0.05;
  } },
  /** His ear to one shoulder, then to the other. */
  neck: { T: 3.8, at: (u, a, _s, w) => {
    const k = held(u, 0.14, 0.18), t = Math.sin(clamp((u - 0.08) / 0.84, 0, 1) * turn);
    a.head = [k * 0.08 * Math.abs(t), k * t * w * 0.1, k * w * t * 0.4];
    a.up[t * w > 0 ? 1 : 0] = -k * Math.abs(t) * 0.08;
  } },
  /** One arm long over his head and bent to the other side, and back. (His left: the big number stands on his right.) */
  reach: { T: 4.6, side: 0, at: (u, a) => {
    const k = held(u, 0.3, 0.32), more = held(u, 0.5, 0.42);
    a.hand[0].set(0.11 - 0.05 * more, 1 + 0.02 * more, 0.02);
    a.k[0] = k;
    a.way[0] = { finger: [-0.6, 1, 0], palm: [-1, -0.4, 0.3] };
    a.up = [k * 0.3, -k * 0.06];
    a.chest = [-k * 0.05, 0, k * 0.17 * more];
    a.head = [0, -k * 0.1, k * 0.1 * more];
  } },
  /** Loosens an ankle: heel up, round on the ball of his foot; he looks down at his shoe. */
  ankle: { T: 3.6, at: (u, a, s, w) => {
    const k = held(u, 0.2, 0.22);
    a.heel[s] = k * 0.5;
    a.swing[s] = k * 0.3 * Math.sin(u * turn * 2.5);
    a.head = [k * 0.42, k * w * 0.16, 0];
    a.chest[0] = k * 0.04;
  } },
  /** Up and down in the knees, three times: ready to go. */
  bounce: { T: 2.1, at: (u, a) => {
    const k = held(u, 0.12, 0.2), b = 0.5 - 0.5 * Math.cos(u * turn * 3);
    a.dip = k * 0.028 * b;
    a.up = [k * 0.1 * b, k * 0.1 * b];
    a.chest[0] = k * 0.05 * b;
    a.head[0] = -k * 0.03 * b;
  } },
  /** Something over there: he looks, and back. */
  glance: { T: 2.8, at: (u, a, _s, w) => {
    const k = held(u, 0.16, 0.2);
    a.head = [-k * 0.03, k * w * 0.62, k * w * 0.05];
    a.chest[1] = k * w * 0.1;
  } },
  /** From before a game (nba-pregame, 49 KB, asked for once he stands there): turning from side to side. */
  twist: { T: 3.6, pack: "pg_twist" },
  /** Basketball: one is thrown to him, he has it under his arm a while, spins it on a finger and throws it back. */
  ball: { T: 11.5, ball: true },
};
type Held = (t: number, a: Ask, sleeves: boolean) => Partial<Features>;
/**
 * After a game, on the result screen: held, on top of how he stands (his breath and his weight go on). `t` counts from when he began it;
 * what comes back is his face.
 */
export const AFTER_GAME: Record<AfterGame, Held> = {
  /** Both fists up over him, pumping, and a shout. In pads the arms stay under the shoulders: the sleeve doesn't go up with them. */
  bigWin: (t, a, sleeves) => {
    const k = ease(t / 0.45), pump = Math.max(0, Math.sin(t * 6.5)) * ease((2.6 - t) / 0.8);
    const [x, y, z] = sleeves ? [0.235, 0.85, 0.11] : [0.2, 0.99, 0.07];
    a.hand[0].set(x, y + 0.035 * pump, z);
    a.hand[1].set(-x, y + 0.035 * pump, z);
    a.k = [k, k];
    a.way = [{ finger: [0.1, 1, 0.1], palm: [-1, 0, 0.2] }, { finger: [-0.1, 1, 0.1], palm: [1, 0, 0.2] }];
    a.up = [k * 0.22, k * 0.22];
    a.chest[0] = -0.07 * k;
    a.head[0] = -0.16 * k;
    // (A shout is round: a wide mouth opens only a crack.)
    return { open: 1, smile: 0.52, teeth: 1, wide: -0.22, brow: 0.7, under: 0.45, fold: 0.7 };
  },
  /** One fist, low and short, two nods and a grin. */
  win: (t, a) => {
    const k = ease(t / 0.4), nod = Math.max(0, Math.sin(t * 7)) * ease((1.9 - t) / 0.6);
    a.hand[0].set(0.13, 0.735 + 0.025 * nod, 0.155);
    a.k = [k, 0];
    a.way[0] = { finger: [-0.3, 0.8, 0.5], palm: [-1, 0, -0.2] };
    a.head = [0.14 * nod - 0.04, 0, 0.05 * k];
    return { smile: 1, open: 0.4, teeth: 1, wide: 0.35, under: 0.75, brow: 0.3, fold: 0.6 };
  },
  /** Hands on his hips, looking at the floor. */
  closeLoss: (t, a) => {
    const k = ease(t / 0.6);
    a.hand[0].set(0.19, 0.6, -0.02);
    a.hand[1].set(-0.19, 0.6, -0.02);
    a.k = [k, k];
    a.way = [{ finger: [-0.3, -0.75, 0.6], palm: [-1, -0.2, 0] }, { finger: [0.3, -0.75, 0.6], palm: [1, -0.2, 0] }];
    a.head = [0.42 * k, 0.1 * k, 0.04 * k];
    a.chest[0] = 0.07 * k;
    a.up = [-0.04 * k, -0.04 * k];
    return { smile: -0.7, press: 0.5, inner: 0.7, eyes: -0.45, up: -0.5 };
  },
  /** Both hands on top of his head, eyes nearly shut. In pads: a hand over his face. */
  badLoss: (t, a, sleeves) => {
    const k = ease(t / 0.7);
    if (sleeves) {
      a.hand[1].set(-0.02, 0.905, 0.12);
      a.k = [0, k];
      a.way[1] = { finger: [0.5, 0.85, 0.1], palm: [0.1, 0, -1] };
      a.head = [0.3 * k, 0, 0];
    } else {
      a.hand[0].set(0.09, 1.045, 0.015);
      a.hand[1].set(-0.09, 1.045, 0.015);
      a.k = [k, k];
      a.way = [{ finger: [-1, 0.1, -0.2], palm: [0, -1, 0] }, { finger: [1, 0.1, -0.2], palm: [0, -1, 0] }];
      a.up = [k * 0.2, k * 0.2];
      a.head = [0.16 * k, 0, 0];
    }
    a.chest[0] = 0.05 * k;
    return { smile: -0.9, press: 0.4, inner: 1, eyes: -1.8, under: 0.5, frown: 0.6 };
  },
  /** A great game in a lost one: chin up, a hand on his chest, no smile. */
  proudLoss: (t, a, sleeves) => {
    const k = ease(t / 0.6);
    a.hand[1].set(-0.01, 0.725, sleeves ? 0.165 : 0.12);
    a.k = [0, k];
    a.way[1] = { finger: [1, 0.35, 0.05], palm: [0, 0, -1] };
    a.head = [-0.1 * k, 0, 0];
    a.chest[0] = -0.06 * k;
    return { press: 0.55, brow: -0.25, inner: -0.3, eyes: -0.2, smile: -0.1 };
  },
  /** Holds his side, bent a little over it, and it shows. */
  hurt: (t, a, sleeves) => {
    const k = ease(t / 0.5), wince = 0.5 + 0.5 * Math.sin(t * 1.9);
    a.hand[1].set(-0.055, sleeves ? 0.66 : 0.65, sleeves ? 0.17 : 0.13);
    a.k = [0, k];
    a.way[1] = { finger: [0.9, 0.1, -0.2], palm: [0, 0, -1] };
    a.up = [-k * 0.05, k * 0.14];
    a.head = [0.24 * k, 0.1 * k, 0.18 * k];
    a.chest = [0.1 * k, 0, 0.11 * k];
    a.dip = 0.012 * k;
    return { smile: -0.6, press: 0.45, open: 0.15 * wince, teeth: 1, inner: 0.8, eyes: -0.9 - 0.5 * wince, under: 0.7, frown: 0.9, fold: 0.5 };
  },
};

/** What he may do on his own, by turns. */
const OWN = Object.keys(ACTS);
/** What needs more room than a picture from the waist up has, or isn't seen in one. */
const WHOLE = new Set(["reach", "ankle", "ball"]);
/** How long he looks at whoever is watching (seconds). */
const SEEN = { hello: 3, nod: 1.9, grin: 2.2 };
/** A real ball (feet). */
const R = 0.39;

export class Alive {
  private readonly H: number;
  private clock = 0;
  /** His weight: where it is (−1 his right leg, 1 his left), how fast it goes there, where to, and until when. */
  private lean = { at: 0.55, v: 0, to: 0.55, until: 3.4 };
  /** His arms, hanging: how far they have swung, and how fast. */
  private readonly hang = [0, 0].map(() => ({ at: 0, v: 0 }));
  /** Where his feet stand (heights, in his own space) and how they point. */
  private feet: { at: THREE.Vector3; q: THREE.Quaternion }[] | null = null;
  private now: { id: string; act: Act; t: number; s: 0 | 1 } | null = null;
  private next: number;
  private bag: string[] = [];
  private last = "";
  /** How much of him a recorded move has. */
  private rec = 0;
  private ball: { mesh: THREE.Group; own: { dispose(): void }[] } | null = null;
  private spun = 0;
  /** How far through a breath he is. */
  private air = 0;
  /** On the result screen: what the game was. Then he only holds that. */
  after: AfterGame | null = null;
  /** His face while he does. */
  wearing: Partial<Features> | null = null;
  private since = 0;
  private was: AfterGame | null = null;
  /** How his career is going, as far as it shows on him. */
  feeling: Feeling = HIMSELF;
  /** Where whoever is watching stands: how far to his left (radians). */
  front = 0;
  /** He has seen who is watching: the look as the screen opens, or what he does when he is tapped. */
  private seen: { kind: "hello" | "nod" | "grin"; t: number } | null = { kind: "hello", t: 0 };
  private taps = 0;
  /** What his face shows just now: a mood and how much of it. */
  get face(): [Mood, number] {
    const s = this.seen, f = this.feeling;
    if (s && s.t > 0.35 && s.t < SEEN[s.kind] - 0.5) return s.kind === "hello" ? f.hello : s.kind === "grin" ? ["laugh", 0.75] : ["smile", f.rest[0] === "sad" ? 0.35 : 0.8];
    return f.rest;
  }
  /** Tapped: he looks at you and nods, or grins (never after a loss). */
  tapped() {
    if (this.o.scene || this.after) return;
    if (this.seen && this.seen.kind !== "hello" && this.seen.t < 0.6) return;
    this.seen = { kind: this.taps++ % 2 && this.feeling.rest[0] !== "sad" ? "grin" : "nod", t: 0 };
  }
  /** Only his breath: whoever wants less movement on the phone. */
  still = false;
  constructor(private readonly ath: Athlete, private readonly o: { ball?: boolean; /** Seen from the waist up only. */ half?: boolean; /** In football's jersey: its sleeve doesn't go up with an arm over his head. */ sleeves?: boolean; /** In a scene of the story: nobody is watching him. */ scene?: boolean; seed?: number } = {}) {
    this.H = ath.H;
    this.next = 4.5 + this.chance() * 2;
    if (o.scene) this.seen = null;
    void want("nba-pregame");
  }
  private seeds = 0;
  private chance() {
    const x = Math.sin((this.o.seed ?? performance.now() % 1000) * 12.9898 + ++this.seeds * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }
  /** How firmly he is stood up straight (`standTall`): not while a recorded move has him. */
  get tall() {
    return 1 - 0.96 * this.rec;
  }
  get doing() {
    return this.now?.id ?? null;
  }
  /** One of them now (`side` 0: with his left). */
  does(id: string, side: 0 | 1 = ACTS[id]?.side ?? (this.chance() < 0.5 ? 0 : 1)) {
    const act = ACTS[id];
    if (!act || (act.pack && !has(act.pack, "nba"))) return false;
    this.now = { id, act, t: 0, s: side };
    this.last = id;
    if (act.pack) this.ath.play(act.pack as AnyMove, act.T, { in: 0.35, out: 0.4 });
    return true;
  }
  private pick() {
    if (!this.bag.length) {
      this.bag = OWN.filter((id) => (id !== "ball" || this.o.ball) && !(this.o.half && WHOLE.has(id)) && !(this.o.sleeves && id === "reach")).map((id) => [this.chance(), id] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      // (Never the same twice running, not even from one round into the next.)
      if (this.bag[0] === this.last) this.bag.push(this.bag.shift()!);
    }
    return this.bag.shift()!;
  }

  frame(dt: number) {
    const { ath, H } = this, b = ath.bones, a = nothing();
    this.clock += dt;
    const t = this.clock, k = this.still ? 0 : 1;
    // ── what he does ──
    if (this.after !== this.was) (this.was = this.after), (this.since = 0), (this.now = null), (this.seen = null);
    const now = this.now;
    this.wearing = null;
    if (this.after) {
      this.since += dt;
      // (Whoever wants less movement gets the pose as it ends up, without the pumping and nodding.)
      this.wearing = AFTER_GAME[this.after](this.still ? 8 : this.since, a, !!this.o.sleeves);
      a.head[1] += clamp(this.front, -0.6, 0.6) * 0.6;
    } else if (now) {
      now.t += dt;
      if (now.t >= now.act.T) {
        this.now = null;
        // (Worn down he does less.)
        this.next = t + 8 + 4 * this.feeling.tired + this.chance() * (7 - 4 * this.feeling.tired);
      } else now.act.at?.(now.t / now.act.T, a, now.s, now.s ? -1 : 1);
    } else if (k && t >= this.next && !this.does(this.pick())) this.next = t + 0.5;
    const rec = this.now?.act.pack ? Math.min(ease(this.now.t / 0.55), ease((this.now.act.T - this.now.t) / 0.6)) : 0;
    this.rec = rec;
    if (this.now?.act.ball) this.juggle(this.now.t, a);
    // ── who is watching ──
    const sees = this.seen, tired = this.feeling.tired;
    if (sees && (sees.t += dt) >= SEEN[sees.kind]) this.seen = null;
    else if (sees) {
      // (What he does with his hands goes on; his head is yours for a moment.)
      const l = held(sees.t / SEEN[sees.kind], 0.2, 0.25), nod = this.still ? 0 : l * Math.max(0, Math.sin(((sees.t - 0.35) / 0.42) * Math.PI)) * (sees.kind === "nod" ? 0.2 : sees.kind === "hello" ? 0.08 : 0);
      a.head = [a.head[0] * (1 - l) + nod * (sees.t > 0.35 && sees.t < 1.19 ? 1 : 0), a.head[1] * (1 - l) + clamp(this.front, -0.75, 0.75) * 0.8 * l, a.head[2] * (1 - l)];
    }
    // (Worn down: his shoulders hang, his back is a little round.)
    a.up = [a.up[0] - 0.14 * tired, a.up[1] - 0.14 * tired];
    a.fore = [a.fore[0] + 0.08 * tired, a.fore[1] + 0.08 * tired];
    a.chest[0] += 0.09 * tired;
    a.head[0] += 0.05 * tired;
    // ── his weight ──
    const L = this.lean;
    if (t >= L.until) {
      // (Mostly over to the other leg; now and then in the middle.)
      L.to = this.chance() < 0.2 ? 0.1 * Math.sign(-L.to || 1) : -Math.sign(L.to || 1) * (0.55 + 0.45 * this.chance());
      L.until = t + 4 + this.chance() * 4;
    }
    const busy = this.now ? 0.55 : 1, acc = 9 * (L.to * k * busy - L.at) - 5.6 * L.v;
    L.v += acc * dt;
    L.at += L.v * dt;
    // ── in, a little longer out ──
    this.air = (this.air + dt / (3.5 - 0.9 * tired)) % 1;
    const br = this.air, breath = (br < 0.42 ? ease(br / 0.42) : 1 - ease((br - 0.42) / 0.58)) * (1 + 0.8 * tired);
    const hips = b[BI.hips]!;
    const w = L.at, on = (i: number, x: number, y: number, z: number) => b[i]!.quaternion.premultiply(_q.setFromEuler(_e.set(x, y, z, "YXZ")));
    // (Nothing of the recorded stand's own way over the floor: that is what pushed him about like a statue on wheels.)
    hips.position.x = hips.position.x * rec * 0.5 + w * 0.021 * H;
    hips.position.z = hips.position.z * rec * 0.5 - 0.004 * Math.abs(w) * H;
    on(BI.hips, 0, -w * 0.05, w * 0.062);
    on(BI.spine, 0.012 * breath, w * 0.03, -w * 0.06);
    on(BI.chest, a.chest[0] - 0.05 * breath, a.chest[1] + w * 0.03, a.chest[2] - w * 0.042);
    on(BI.neck, a.head[0] * 0.4 + 0.02 * breath, a.head[1] * 0.4, -a.head[2] * 0.4 + w * 0.02);
    on(BI.head, 0.31 + a.head[0] * 0.6 + 0.012 * breath, a.head[1] * 0.6, -a.head[2] * 0.6 + w * 0.02);
    for (const s of [0, 1] as const) {
      const m = s ? -1 : 1, g = this.hang[s]!;
      // (Shoulders up: his arms stay down at his sides, or his hands would leave the picture. His left a little closer: the edge is there.)
      // Each arm hangs: it stays behind when he goes over, and swings out.
      g.v += (-34 * g.at - 5 * g.v - acc * 0.32) * dt;
      g.at += g.v * dt;
      on(s ? BI.clavn : BI.clavp, 0, -m * a.fore[s], m * (a.up[s] + 0.085 * breath));
      on(s ? BI.armn : BI.armp, 0.03 * Math.sin(t * 0.8 + s * 2) * k - 0.02 * breath, 0, clamp(g.at, -0.16, 0.16) - (s ? 0 : 0.05) - m * 0.85 * Math.max(0, a.up[s]) * (1 - a.k[s]) + m * (0.03 * breath - 0.03 * Math.max(0, m * w)));
      on(s ? BI.foren : BI.forep, -0.05 * Math.max(0, -m * w) + 0.02 * Math.sin(t * 0.63 + s) * k, 0, 0);
    }
    // ── feet ──
    const [root, dip] = [ath.root, a.dip + 0.0035 * Math.abs(w) + 0.0015 * (1 - breath)];
    root.updateMatrixWorld(true);
    if (!this.feet) {
      // (Where he stands with his weight in the middle; level, whatever the pose has them at.)
      this.feet = [BI.footp, BI.footn].map((i) => ({ at: root.worldToLocal(b[i]!.getWorldPosition(V())).divideScalar(H), q: b[i]!.getWorldQuaternion(new THREE.Quaternion()).premultiply(root.getWorldQuaternion(_q).invert()) }));
      const y = (this.feet[0]!.at.y + this.feet[1]!.at.y) / 2, mid = (this.feet[0]!.at.x + this.feet[1]!.at.x) / 2;
      for (const f of this.feet) (f.at.y = y), (f.at.x -= mid);
      this.high = hips.position.y / H;
    }
    hips.position.y = (this.high - dip) * H;
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(_q3);
    this.feet.forEach((f, s) => {
      const heel = a.heel[s as 0 | 1], q = _q2.copy(f.q).premultiply(_q.setFromEuler(_e.set(heel, a.swing[s as 0 | 1], 0, "YXZ")));
      // (On the ball of his foot: that stays where it is, his heel comes up round it.)
      const ball = _d.set(0, -0.036, 0.085);
      const at = _c.copy(ball).applyQuaternion(f.q).add(f.at).sub(ball.applyQuaternion(q)).multiplyScalar(H);
      this.leg(s ? BI.thighn : BI.thighp, root.localToWorld(at), q.premultiply(_q3));
    });
    // ── hands ──
    for (const s of [0, 1] as const) {
      const n = s ? BI.handn : BI.handp;
      if (a.k[s] > 0.01) ath.stretch(s, root.localToWorld(_y.copy(a.hand[s]).multiplyScalar(H)), a.k[s]);
      const way = a.way[s];
      if (way) this.point(s, way, a.k[s] * (way.k ?? 1));
      if (a.roll[s]) b[s ? BI.twistn : BI.twistp]!.quaternion.multiply(_q.setFromAxisAngle(_x.copy(b[n]!.position).normalize(), a.roll[s]));
      if (a.wrist[s]) b[n]!.quaternion.multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), a.wrist[s]));
    }
    root.updateMatrixWorld(true);
    if (this.now?.act.ball) this.carry(this.now.t, dt);
    else if (this.ball) this.ball.mesh.visible = false;
  }
  private high = 0.55;
  /** His hand, as far as `k`, with its fingers and its palm that way. */
  private point(s: 0 | 1, way: NonNullable<Way>, k: number) {
    const b = this.ath.bones, hand = b[s ? BI.handn : BI.handp]!, f = V(...way.finger).normalize(), was = V(), palm = V();
    this.ath.palm(s, _x, palm);
    was.copy(b[s ? BI.fingn : BI.fingp]!.getWorldPosition(V())).sub(hand.getWorldPosition(_x)).normalize();
    const frame = (d: THREE.Vector3, p: THREE.Vector3) => {
      const z = p.clone().addScaledVector(d, -p.dot(d)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d.clone().cross(z), d, z));
    };
    const to = frame(f, V(...way.palm)).premultiply(_q3).multiply(frame(was, palm).invert()).multiply(hand.getWorldQuaternion(new THREE.Quaternion()));
    hand.quaternion.slerp(hand.parent!.getWorldQuaternion(_q).invert().multiply(to), k);
    hand.updateWorldMatrix(false, true);
  }

  /** Hip and knee so that his foot is there; the knee forward, a little out. */
  private leg(i: number, to: THREE.Vector3, foot: THREE.Quaternion) {
    const b = this.ath.bones, [u, l, e] = [b[i]!, b[i + 1]!, b[i + 2]!];
    u.getWorldPosition(_a);
    l.getWorldPosition(_b);
    e.getWorldPosition(_x);
    const [L1, L2] = [_a.distanceTo(_b), _b.distanceTo(_x)], far = L1 + L2, soft = 0.03 * far;
    let D = _a.distanceTo(to);
    // (Never quite straight: a knee that locks jumps when it opens again.)
    if (D > far - soft) D = far - soft * Math.exp(-(D - far + soft) / soft);
    const cos = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1);
    const d = to.clone().sub(_a).normalize(), way = V(i === BI.thighp ? 0.22 : -0.22, 0, 1).applyQuaternion(_q3);
    way.addScaledVector(d, -way.dot(d)).normalize();
    const knee = d.clone().multiplyScalar(cos).addScaledVector(way, Math.sqrt(1 - cos * cos));
    const point = (o: THREE.Object3D, from: THREE.Vector3, dir: THREE.Vector3) => {
      o.parent!.getWorldQuaternion(_q);
      o.quaternion.premultiply(_q.clone().invert().multiply(new THREE.Quaternion().setFromUnitVectors(from.normalize(), dir)).multiply(_q));
      o.updateWorldMatrix(false, true);
    };
    point(u, _b.sub(_a), knee);
    const end = _a.clone().addScaledVector(d, D);
    point(l, e.getWorldPosition(_b).sub(l.getWorldPosition(_x)), end.sub(_x).normalize());
    e.quaternion.copy(l.getWorldQuaternion(_q).invert().multiply(foot));
    e.updateWorldMatrix(false, true);
  }

  // ── the ball ──────────────────────────────────────────────────────────────
  /** In (to 0.75 s), under his arm, up on his finger (5.4 to 9.6), and away (from 10.5). */
  private phase(t: number) {
    return { come: clamp(t / 0.75, 0, 1), up: ease((t - 5.2) / 0.8) * (1 - ease((t - 9.3) / 0.6)), go: clamp((t - 10.35) / 0.75, 0, 1), away: ease((t - 9.75) / 0.35) };
  }
  private spot(t: number, out: THREE.Vector3) {
    const p = this.phase(t), r = R / this.H, hip = _a.set(0.125 + r * 0.8, 0.55, 0.035), tip = _b.set(0.17, 0.93, 0.2), hold = _d.set(0.16, 0.68, 0.22);
    // From catching it, before him, to under his arm.
    const tuck = ease((t - 0.75) / 0.6) * (1 - p.away);
    out.copy(hold).lerp(hip, tuck).lerp(tip, p.up);
    if (p.come < 1) out.set(hold.x + 1.15 * (1 - p.come), hold.y + 0.1 * (1 - p.come) + 0.28 * Math.sin(Math.PI * p.come), hold.z + 0.1 * (1 - p.come));
    if (p.go > 0) out.set(hold.x + 1.3 * p.go, hold.y + 0.34 * Math.sin(Math.PI * p.go * 0.62), hold.z + 0.1 * p.go);
    return out;
  }
  private juggle(t: number, a: Ask) {
    const p = this.phase(t), r = R / this.H, at = this.spot(clamp(t, 0.75, 10.35), V());
    const k = ease((t - 0.25) / 0.5) * (1 - ease((t - 10.6) / 0.7));
    // Under it when it is before him or on his finger, round the outside of it on his hip.
    const tuck = ease((t - 0.75) / 0.6) * (1 - p.away) * (1 - p.up);
    a.hand[0].copy(at).add(_a.set(r * 0.9 * tuck, -(r + 0.035 + 0.06 * p.up) * (1 - tuck) - 0.02 * tuck, 0.02 * tuck - 0.02 * (1 - tuck)));
    a.k[0] = k;
    // (Flat under it, then up on one finger.)
    if (tuck < 1) a.way[0] = { finger: [-0.2 * (1 - p.up), p.up, 0.9 * (1 - p.up) + 0.05], palm: [0, 1 - p.up, -p.up], k: 1 - tuck };
    a.head = [0.34 * tuck * (1 - ease((t - 1.6) / 0.6)) - 0.05 * p.up, 0.5 * (1 - ease((t - 0.6) / 0.5)) * ease(t / 0.2) + 0.3 * p.up + 0.45 * p.away * (1 - ease((t - 10.9) / 0.5)), 0];
    a.chest[1] = 0.1 * p.up;
  }
  private carry(t: number, dt: number) {
    const { ath, H } = this;
    this.ball ??= ballOf(ath);
    const { mesh } = this.ball, p = this.phase(t);
    mesh.visible = true;
    const at = this.spot(t, _c).multiplyScalar(H);
    // (On his finger it goes where his finger goes.)
    mesh.position.copy(at);
    if (p.up > 0 && p.up < 1.01) {
      ath.root.worldToLocal(ath.bones[BI.fingp]!.getWorldPosition(_x));
      _x.y += R + 0.03 * H;
      mesh.position.lerp(_x, p.up);
    }
    this.spun += (p.up > 0.6 ? 14 * p.up : p.come < 1 || p.go > 0 ? 7 : 0) * dt;
    mesh.rotation.set(0.35 * p.up, this.spun, 0.2 * (1 - p.up));
    if (t > 0.75 && t < 10.35 && p.up < 0.5) ath.hug(0, ath.root.localToWorld(_d.copy(mesh.position)), R, (1 - p.up * 2) * ease((t - 0.7) / 0.3) * (1 - ease((t - 9.75) / 0.35)));
  }
  dispose() {
    this.ball?.mesh.removeFromParent();
    for (const o of this.ball?.own ?? []) o.dispose();
    this.ball = null;
  }
}

function ballOf(ath: Athlete) {
  const own: { dispose(): void }[] = [], mesh = new THREE.Group();
  const add = (g: THREE.BufferGeometry, c: string) => {
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }), o = new THREE.Mesh(g, m);
    own.push(g, m);
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    mesh.add(o);
    return o;
  };
  add(new THREE.SphereGeometry(R, 32, 20), "#c8622b");
  for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) add(new THREE.TorusGeometry(R, 0.012, 6, 48), "#2a1a14").rotation.set(x, y, 0);
  ath.root.add(mesh);
  return { mesh, own };
}
