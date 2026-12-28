/**
 * City · his body on the skateboard. Made by hand in code, as a puppet is: a few numbers say where his hips are, how his chest is turned, where
 * his hands hang; his feet are never numbers but PLACES: on the grip, or on the street, and there they stay to the hair until they leave.
 * Between two places a foot flies, and it leaves and lands at the speed of what it leaves and lands on, so nothing drags and nothing jumps.
 *
 * Whoever rides him (board-ride.ts) says once a picture what he does (`Ride`); from a walk and back into one the walk's own body (you-body.ts)
 * takes over limb by limb. Feet in feet; angles in radians, + to his left / nose up; heading 0 looks toward +z, his left is +x.
 */
import * as THREE from "three";
import { type Athlete, BI } from "@/components/rebuild/athlete/athlete";
import { BOARD, type Board, gripAt } from "./board";

export type Doing = "off" | "walk" | "on" | "stand" | "push" | "glide" | "brake" | "hop" | "grind" | "drop" | "leave";
export interface Ride {
  state: Doing;
  /** Seconds in that state. */
  t: number;
  /** Along the nose, feet a second; how far he leans into the curve (+ left). */
  speed: number;
  lean: number;
  /** The pushing foot is on the ground, and how far the board has rolled since it came down. */
  touch: boolean;
  foot: number;
  /** Hopping: only up, or with a flip under him. */
  trick?: "ollie" | "kickflip" | undefined;
  /** How high the wheels are over the street, for "grind" (on an edge) and "drop" (off its end, until he is down); and for a hop that began on one. */
  high?: number | undefined;
  /** A wall took him off. */
  hit?: boolean;
  /** How high the ground is at a place: for a kerb, which one axle takes after the other. Left out: flat, as high as he is put. */
  ground?: (x: number, z: number) => number;
}
/** How long the ones with an end of their own take (seconds). */
/** A hop: when the tail hits the street, when he is down again, when he is through; and how high the wheels get (feet). */
export const HOP = { pop: 0.26, lands: 0.91, ends: 1.3, up: 1.7 } as const;
/** How high the board is in it, for whoever asks what he clears. */
export const hopHeight = (t: number): number => {
  const u = (t - HOP.pop) / (HOP.lands - HOP.pop);
  return u <= 0 || u >= 1 ? 0 : 4 * HOP.up * u * (1 - u);
};
/** When in a push the foot comes down (seconds). */
export const DOWN = 0.3;
export const LASTS = { on: 1, push: 0.8, leave: 1, hop: 1.3 } as const;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 to 1 between a and b, softly. */
const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * t * (t * (6 * t - 15) + 10);
};
/** Up and down again: 0 at a and c, 1 at b. */
const bump = (a: number, b: number, c: number, x: number) => (x < b ? ease(a, b, x) : 1 - ease(b, c, x));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const [X, Y] = [V(1, 0, 0), V(0, 1, 0)];

// ── how he holds himself ────────────────────────────────────────────────────
/**
 * Seen along the board: x to its left (his heels' side), z toward its nose; hips and hands in heights of his. `turn` 0 faces the nose, −1.57 to
 * the right side. `bow` bends forward over his own toes, `tip` sinks a shoulder to his left. Hands: from the middle of his shoulders, as his
 * chest is turned (x to his left, y up, z before him).
 */
const PARTS = ["hipX", "hipY", "hipZ", "hipTurn", "hipBow", "hipTip", "turn", "bow", "tip", "lx", "ly", "lz", "rx", "ry", "rz", "shrug"] as const;
type Part = (typeof PARTS)[number];
type Pose = Record<Part, number>;
const GLIDE: Pose = { hipX: 0.012, hipY: 0.5, hipZ: -0.012, hipTurn: -1.12, hipBow: 0.16, hipTip: 0, turn: -0.86, bow: 0.3, tip: 0.02, lx: 0.245, ly: -0.25, lz: 0.12, rx: -0.27, ry: -0.235, rz: -0.02, shrug: 0 };
/** Rolling along with nothing to do: up on easy legs, his arms hanging. */
const EASY: Pose = { ...GLIDE, hipY: 0.54, hipZ: 0, hipTurn: -1.08, hipBow: 0.05, turn: -0.74, bow: 0.13, lx: 0.215, ly: -0.29, lz: 0.05, rx: -0.225, ry: -0.285, rz: 0.01 };
/** One foot down beside the board, waiting. */
const STAND: Pose = { ...GLIDE, hipX: -0.045, hipY: 0.535, hipZ: 0.03, hipTurn: -0.42, hipBow: 0.05, hipTip: -0.02, turn: -0.25, bow: 0.1, tip: 0, lx: 0.19, ly: -0.3, lz: 0.03, rx: -0.19, ry: -0.3, rz: 0.03 };
/** Over his front foot, his chest to the nose: the leg behind him pushes. */
const REACH: Pose = { ...GLIDE, hipX: -0.03, hipY: 0.468, hipZ: 0.075, hipTurn: -0.22, hipBow: 0.34, hipTip: -0.05, turn: -0.12, bow: 0.62, tip: -0.03, lx: 0.2, ly: -0.25, lz: -0.09, rx: -0.17, ry: -0.21, rz: 0.2 };
const DRIVE: Pose = { ...REACH, hipY: 0.452, hipZ: 0.1, hipTurn: -0.34, hipBow: 0.42, turn: 0.02, bow: 0.68, lx: 0.17, ly: -0.2, lz: 0.22, rx: -0.21, ry: -0.24, rz: -0.13 };
const BRAKE: Pose = { ...GLIDE, hipX: 0.03, hipY: 0.452, hipZ: -0.125, hipTurn: -1.0, hipBow: 0.2, turn: -0.78, bow: 0.32, tip: -0.12, lx: 0.27, ly: -0.12, lz: 0.13, rx: -0.29, ry: -0.13, rz: 0.02 };
const blend = (a: Pose, b: Pose, k: number): Pose => Object.fromEntries(PARTS.map((p) => [p, mix(a[p], b[p], k)])) as Pose;

/** Where his feet stand on the grip (the ankle, from the board's middle) and which way they point. */
const FRONT = { x: 0.1, z: 0.88, turn: -1.02 }, FRONT_ON = { x: 0.03, z: 0.8, turn: -0.42 };
const BACK = { x: 0.16, z: -0.86, turn: -1.5 }, TAIL = { x: 0.15, z: -1.36, turn: -1.42 };
/** How high an ankle is over what it stands on, and how far before it the ball of the foot is (heights). */
const [ANKLE, BALL] = [0.0418, 0.078];
/** How far before him the pushing foot comes down (feet, from the board's middle), and how far beside the board. */
const [AHEAD, BESIDE] = [1.02, -0.8];

// ── under his arm, and on its way there and back ───────────────────────────
/** Its tail swung out so far: from behind one sees the deck, not an edge. */
const ASWING = -0.44;
/** Where the board is from him (feet; x to his left, z before him) and how it is turned: the grip to his ribs, the wheels out, the nose a little up. */
const UNDER = { at: V(1.68, 3.5, -0.36), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.24, ASWING, Math.PI / 2 - 0.02, "YXZ")) };
const FLAT = new THREE.Quaternion();
/** How far before him he lays it down; when he lets go, when it is on the ground, when his feet leave the walk for it. */
const LAID = { z: 1.75, x: 0.12 }, LET = 0.27, LANDS = 0.42, STEPS = [0.33, 0.44] as const;
/** His left hand as it was made: along the fingers, and out of the palm. */
const HAND = { along: V(0.02636, -0.03282, 0.05262).normalize(), palm: V(-0.03282, -0.02636, 0).normalize() };
/** The end of the tail, which it stands up on. */
const TAILEND = V(0, 0.6, -1.64);

type Where = "grip" | "street" | "air" | "walk";
interface Foot {
  on: Where;
  /** On the grip or in the air: along the board. On the street: in the world. The ankle's place under it (y: what it stands on). */
  at: THREE.Vector3;
  turn: number;
  /** Heel up, the ball stays. */
  heel: number;
  fly: { from: THREE.Vector3; v0: THREE.Vector3; to: THREE.Vector3; v1: THREE.Vector3; t: number; T: number; lift: number; turn: [number, number]; heel: [number, number]; then: Where; over: [number, number] } | null;
  /** How much of its height is the grip's (1) and not the street's, and how fast it goes just now, from him. */
  over: number;
  v: THREE.Vector3;
}
const foot = (): Foot => ({ on: "walk", at: V(), turn: 0, heel: 0, fly: null, over: 0, v: V() });

interface Bend { bend?: never }
/** Two directions as a turn: where a limb points and what it bends about. */
const basis = (d: THREE.Vector3, n: THREE.Vector3, out: THREE.Quaternion) => {
  const x = n.clone().addScaledVector(d, -n.dot(d));
  if (x.lengthSq() < 1e-9) x.set(1, 0, 0).addScaledVector(d, -d.x);
  x.normalize();
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, d, x.clone().cross(d)));
};

export class BoardBody {
  /** The board under his left arm (0) or free of him (1). */
  readonly root: THREE.Object3D;
  private readonly H: number;
  /** What his numbers are now and how fast they go: they follow what is asked of them, each part of him in its own time. */
  private readonly now: Pose = { ...GLIDE };
  private readonly v = Object.fromEntries(PARTS.map((p) => [p, 0])) as Pose;
  private readonly feet: [Foot, Foot] = [foot(), foot()];
  /** How much of him is on the board, and not walking. */
  private much = 0;
  private was: Doing = "walk";
  private at = 0;
  private rolled = 0;
  private roll = 0;
  private pitch = 0;
  private clock = 0;
  private look = 0;
  private dt = 0;
  private ground: (x: number, z: number) => number = () => 0;
  /** The board on uneven ground: its middle higher than he is put, and its nose up (feet, radians); and how far his hips are behind it. */
  private ridge = 0;
  private slope = 0;
  private give = 0;
  private gives = 0;
  private stood = 0;
  /** In a hop: how far his hips go up with it, how far each foot is over the grip, and the flick of the front one (0 to 1). */
  private rise = 0;
  private fell = false;
  private over: [number, number] = [0, 0];
  private flick = 0;
  private free = 0;
  /** Where he looks beside his way, until when, and how often he has. */
  private aside = { to: 0, until: 0, n: 0 };
  private sunk = 0;
  private sinks = 0;
  private readonly toes = [1, 1];
  private readonly gap = [0, 1].map(() => ({ mine: false, known: false, at: V(), q: new THREE.Quaternion(), lastAt: V(), lastQ: new THREE.Quaternion() }));
  /** How far before him the board is while he comes onto it. */
  private ahead = 0;
  /** His left arm is round the board (0 to 1). */
  private holds = 1;
  /** His feet as the walk has them, beside him, and how fast they go there. */
  private readonly walks = [0, 1].map(() => ({ at: V(), v: V(), fresh: true, off: V(), heel: 0 }));
  private readonly rest: { thigh: THREE.Vector3; shin: THREE.Vector3; arm: THREE.Vector3; fore: THREE.Vector3; n: THREE.Vector3; long: number[] }[];
  constructor(readonly ath: Athlete, readonly board: Board) {
    this.H = ath.H;
    this.root = board.root;
    const b = ath.bones;
    this.rest = [0, 1].map((s) => {
      const [t, a] = [s ? BI.thighn : BI.thighp, s ? BI.armn : BI.armp];
      const [thigh, shin, arm] = [b[t + 1]!.position, b[t + 2]!.position, b[a + 1]!.position], fore = b[a + 2]!.position.clone().add(b[a + 3]!.position);
      return { thigh: thigh.clone().normalize(), shin: shin.clone().normalize(), arm: arm.clone().normalize(), fore: fore.clone().normalize(), n: arm.clone().cross(fore).normalize(), long: [thigh.length(), shin.length(), arm.length(), fore.length()] };
    });
  }

  // ── feet ──────────────────────────────────────────────────────────────────
  /** A point beside the board as the street has it, and back. (`x`, `z`, `h`: where the board is.) */
  private world(p: THREE.Vector3, out = V()) {
    const { position: o, rotation: r } = this.ath.root, [s, c] = [Math.sin(r.y), Math.cos(r.y)];
    return out.set(o.x + p.x * c + p.z * s, o.y + p.y, o.z - p.x * s + p.z * c);
  }
  private local(p: THREE.Vector3, out = V()) {
    const { position: o, rotation: r } = this.ath.root, [s, c] = [Math.sin(r.y), Math.cos(r.y)], [x, z] = [p.x - o.x, p.z - o.z];
    return out.set(x * c - z * s, p.y - o.y, x * s + z * c);
  }
  private send(f: Foot, to: { x: number; y?: number; z: number; turn: number }, T: number, then: "grip" | "street" | "walk", speed: number, o: { lift?: number; heel?: number } = {}) {
    const w = this.walks[this.feet.indexOf(f)]!;
    const from = f.on === "street" ? this.local(f.at) : f.on === "walk" ? w.at.clone() : f.at.clone();
    if (f.on === "grip") {
      if (then === "grip") from.z += this.ahead;
      else from.copy(this.local(this.grip(f.at.x, f.at.z, V())));
    }
    // (It leaves with the speed of what it stood on, and comes down with the speed of what it will stand on: the street runs back under him.)
    const v0 = f.on === "walk" ? w.v.clone().setY(0).clampLength(0, 26) : f.on === "air" ? f.v.clone() : V(0, 0, f.on === "street" ? -speed : 0), v1 = V(0, 0, then === "grip" ? 0 : -speed);
    f.fly = { from, v0, to: V(to.x, to.y ?? 0, to.z), v1, t: 0, T, lift: o.lift ?? 0.3, turn: [f.on === "street" ? f.turn - this.ath.root.rotation.y : f.turn, to.turn], heel: [f.heel, o.heel ?? 0], then, over: [f.on === "grip" ? (then === "grip" ? 1 : 0) : f.on === "air" ? f.over : 0, then === "grip" ? 1 : 0] };
    // (Off the street it swings on behind him, as far as a leg does.)
    if (f.on === "street" && then === "grip") v0.z = Math.max(v0.z, -8.5);
    if (f.on === "walk") (f.turn = 0), (f.fly.turn[0] = 0), (f.heel = f.fly.heel[0] = w.heel);
    f.on = "air";
  }
  private fly(f: Foot, dt: number) {
    const a = f.fly;
    if (!a) return;
    a.t += dt;
    const u = clamp(a.t / a.T, 0, 1), [u2, u3] = [u * u, u * u * u];
    const [h0, h1, d0, d1] = [2 * u3 - 3 * u2 + 1, -2 * u3 + 3 * u2, (u3 - 2 * u2 + u) * a.T, (u3 - u2) * a.T];
    const to = a.then === "grip" ? this.ahead : 0, was = f.at.clone();
    f.over = mix(a.over[0], a.over[1], ease(0.1, 0.9, u));
    // (Into the walk: to wherever it has that foot by then, and at its own speed.)
    if (a.then === "walk") {
      const w = this.walks[this.feet.indexOf(f)]!;
      a.to.set(w.at.x, w.at.y, w.at.z), a.v1.copy(w.v).setY(0).clampLength(0, 26), (a.heel[1] = w.heel);
    }
    // (Out to the side first, then along: straight there it would go through his other leg.)
    const side = a.then !== "grip" ? ease(0, 0.6, u) : ease(0.35, 1, u);
    f.at.x = mix(a.from.x, a.to.x, side);
    f.at.z = h0 * a.from.z + h1 * (a.to.z + to) + d0 * a.v0.z + d1 * a.v1.z;
    f.at.y = mix(a.from.y, a.to.y, ease(0.1, 0.9, u)) + a.lift * Math.sin(Math.PI * u) ** 1.3;
    f.turn = a.turn[0] + Math.atan2(Math.sin(a.turn[1] - a.turn[0]), Math.cos(a.turn[1] - a.turn[0])) * ease(0.05, 0.95, u);
    if (dt > 0) f.v.copy(f.at).sub(was).divideScalar(dt);
    // (The heel comes up first and goes down last.)
    f.heel = mix(a.heel[0], a.heel[1], ease(0.3, 1, u)) + 0.55 * a.lift * bump(0, 0.35, 1, u);
    if (u < 1) return;
    f.fly = null;
    f.on = a.then;
    f.heel = a.heel[1];
    f.at.z -= to;
    if (a.then === "street") (this.world(f.at, f.at), (f.at.y = this.ground(f.at.x, f.at.z)), (f.turn += this.ath.root.rotation.y));
  }

  // ── what each thing he does asks of him ───────────────────────────────────
  private asks(r: Ride): Pose {
    const { t, state } = r, quick = clamp(r.speed / 26, 0, 1);
    // Riding: low out of a push, and then he comes up and is at ease; the faster, the less so.
    const deep = blend(GLIDE, { ...GLIDE, hipY: 0.47, bow: 0.42, hipBow: 0.24, ly: -0.2, ry: -0.19, lz: 0.15 }, quick), bent = Math.min(1, Math.abs(r.lean) / 0.2);
    const ease_ = ease(0.15, 1.5, this.free) * (1 - 0.3 * quick) * (1 - ease(0.15, 1, bent));
    let p = blend(deep, EASY, ease_);
    // He is alive: weight from one foot to the other, a breath, shoulders that open and close, arms that swing after.
    const c = this.clock, k = 0.35 + 0.65 * ease_, wave = (f: number, o: number) => Math.sin(c * f + o) * 0.6 + Math.sin(c * f * 1.73 + o * 2.1) * 0.4;
    p.hipZ += 0.022 * k * wave(0.95, 0.4);
    p.hipX += 0.009 * k * wave(1.3, 2);
    p.hipY += 0.009 * k * wave(1.9, 1) - 0.012 * k * Math.max(0, wave(0.7, 3));
    p.turn += 0.13 * k * wave(0.62, 1.2);
    p.hipTurn += 0.05 * k * wave(0.62, 0.9);
    p.bow += 0.04 * k * wave(1.15, 0.1);
    p.tip += 0.05 * k * wave(0.95, 0.9);
    (p.lz += 0.045 * k * wave(1.25, 0.2)), (p.ly += 0.018 * k * wave(1.6, 2.2)), (p.lx += 0.016 * k * wave(1.1, 4));
    (p.rz += 0.045 * k * wave(1.17, 2.9)), (p.ry += 0.018 * k * wave(1.45, 5)), (p.rx -= 0.016 * k * wave(1.05, 1.4));
    if (state === "stand") p = { ...STAND };
    if (state === "push") {
      // Round to the nose and down over the front foot; the leg drives; and back round, rising.
      const k = 1 - ease(0.52, LASTS.push + 0.12, t);
      p = blend(p, blend(REACH, DRIVE, ease(0.26, 0.5, t)), k * ease(-0.02, 0.28, t));
    }
    if (state === "on") {
      // Down with the board in his hand, up over it with the first step, the other leg gives a push, and round to the side.
      p = blend(blend(STAND, REACH, 0.8), DRIVE, ease(0.6, 0.78, t));
      p = blend(p, GLIDE, ease(0.76, 1.05, t));
      const low = bump(0, 0.27, 0.56, t);
      (p.bow += 0.42 * low), (p.hipBow += 0.3 * low), (p.hipY -= 0.05 * low), (p.tip += 0.16 * low);
      p.hipZ += (this.ahead * 0.55) / this.H;
    }
    if (state === "brake") p = blend(p, BRAKE, ease(0, 0.3, t));
    if (state === "hop") {
      // Down, and up off the tail, his knees to his chest, his arms up with him; and down into it again.
      // (Asked for a tenth of a second early: that is how long his body takes to follow.)
      const low = bump(-0.1, 0.1, 0.27, t), up = bump(0.13, 0.42, 0.8, t), sinks = bump(HOP.lands - 0.1, HOP.lands + 0.06, HOP.ends + 0.1, t);
      p = blend(p, GLIDE, 1);
      p.hipY += -0.15 * low + 0.03 * up - 0.16 * sinks;
      p.bow += 0.42 * low + 0.1 * up + 0.38 * sinks;
      p.hipZ += -0.03 * low + 0.025 * up;
      (p.ly += -0.07 * low + 0.26 * up + 0.03 * sinks), (p.ry += -0.08 * low + 0.3 * up + 0.03 * sinks);
      (p.lx += 0.03 * up), (p.rx -= 0.04 * up), (p.lz += 0.05 * up);
    }
    if (state === "grind") {
      // Down onto it, then still in his legs and busy in his arms: he stands on a line no wider than a hand.
      const lands = bump(-0.08, 0.09, 0.5, t), w = (f: number, o: number) => Math.sin(c * f + o);
      p = blend(p, GLIDE, 1);
      p.hipY += 0.02 - 0.1 * lands;
      p.bow += 0.05 + 0.2 * lands;
      p.tip += 0.07 * w(6.1, 0.4), p.hipX += 0.012 * w(6.1, 1.3);
      (p.ly += 0.21 + 0.05 * w(7.3, 1)), (p.ry += 0.24 + 0.05 * w(6.7, 3.1));
      (p.lx += 0.05), (p.rx -= 0.05), (p.lz += 0.04);
    }
    if (state === "drop") {
      const k = ease(0, 0.12, t);
      p = blend(p, GLIDE, 1);
      (p.hipY += 0.05 * k), (p.ly += 0.24), (p.ry += 0.27), (p.lx += 0.03), (p.rx -= 0.03);
    }
    if (state === "leave") {
      // Off to the side he faces, his weight on the tail for a moment, and up, straight, the nose in his hand.
      p = blend(p, { ...STAND, hipX: -0.085, hipZ: -0.02, hipTurn: -0.3, turn: -0.1, bow: 0.24, hipBow: 0.12, hipY: 0.515 }, ease(0, 0.3, t));
      p = blend(p, { ...STAND, hipX: -0.03, hipZ: 0, hipTurn: 0, turn: 0.04, bow: 0.06, hipY: 0.55 }, ease(0.5, 0.9, t));
    }
    // (A kerb: his arms go up as he sinks.)
    const shock = clamp(-this.give * 1.6, -0.5, 0.7);
    (p.ly += 0.16 * shock), (p.ry += 0.18 * shock), (p.bow += 0.2 * Math.abs(shock));
    if (state === "leave" && r.hit) {
      // A wall: his chest goes on for a moment, both hands before him.
      const w = bump(0, 0.14, 0.62, t);
      (p.bow += 0.4 * w), (p.hipZ += 0.03 * w), (p.turn -= p.turn * 0.8 * w);
      (p.lz = mix(p.lz, 0.27, w)), (p.ly = mix(p.ly, -0.03, w)), (p.lx = mix(p.lx, 0.14, w)), (p.rz = mix(p.rz, 0.27, w)), (p.ry = mix(p.ry, -0.04, w)), (p.rx = mix(p.rx, -0.14, w));
    }
    // Into the curve. To his heels he sits back and his arms go forward; to his toes his knees go and his chest stays up.
    const l = clamp(r.lean, -0.45, 0.45), [heels, toes] = [Math.max(0, l), Math.max(0, -l)];
    p.hipY -= 0.12 * Math.abs(l);
    p.hipX += 0.05 * heels - 0.03 * toes;
    p.bow += 0.55 * heels - 0.18 * toes;
    p.hipBow += 0.3 * heels - 0.12 * toes;
    // (His shoulders lead: into the curve, and his hips a little.)
    p.turn += l * 0.75;
    p.hipTurn += l * 0.3;
    p.lz += 0.12 * heels - 0.05 * toes;
    p.rz += 0.14 * heels - 0.06 * toes;
    p.ly += 0.16 * Math.abs(l);
    p.ry += 0.2 * Math.abs(l);
    p.lx += 0.05 * Math.abs(l);
    p.rx -= 0.06 * Math.abs(l);
    return p;
  }

  /** Once a picture, after the walk's own body has moved (or stood) and he has been put where the board is. */
  step(dt: number, said: Ride) {
    const r: Ride = said.state === "off" ? { ...said, state: "walk" } : said;
    this.ground = said.ground ?? (() => this.ath.root.position.y);
    const { ath, H, feet } = this, [L, R] = feet;
    // (One push after the other is the same word twice: its clock begins again.)
    const first = r.state !== this.was || r.t < this.at - 1e-6;
    this.at = r.t;
    this.clock += dt;
    this.dt = dt;
    // (How long he has only rolled along.)
    this.free = r.state === "glide" ? this.free + dt : 0;
    this.rolled += r.speed * dt;
    this.trails(dt, r.speed);
    if (first) this.begin(r);
    this.during(r, first);
    for (const f of feet) this.fly(f, dt);
    this.was = r.state;

    // His numbers go after what is asked: hips first, chest a little later, hands last. That is what makes one move of many.
    const want = this.asks(r);
    for (const p of PARTS) {
      const w = p.startsWith("hip") ? 15 : p === "turn" || p === "bow" || p === "tip" ? 12.5 : 10.5;
      for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
        const q = Math.min(left, 1 / 120);
        this.v[p] += (w * w * (want[p] - this.now[p]) - 2 * 0.86 * w * this.v[p]) * q;
        this.now[p] += this.v[p] * q;
      }
    }
    // (Coming on the walk goes on in his legs while his back is already down with the board; going off it is there again before he is through.)
    const on = r.state === "on" ? clamp((r.t - 0.02) / 0.42, 0, 1) : r.state === "leave" ? 1 - clamp((r.t - 0.58) / 0.4, 0, 1) : r.state === "walk" ? 0 : 1;
    this.much = clamp(this.much + clamp(on - this.much, -4 * dt, 7 * dt), 0, 1);
    this.tips(r, dt);
    if (this.much > 0 || feet.some((f) => f.on !== "walk")) this.puts(r, ease(0, 1, this.much), L, R, H, ath);
    else for (const [k, f] of feet.entries()) {
      this.gap[k]!.known = this.gap[k]!.mine = false;
      if (f.on !== "walk") ((f.on = "walk"), (f.fly = null));
    }
    this.carries(r, dt);
  }

  /** Where the walk has his feet, from him. */
  private trails(dt: number, speed: number) {
    const b = this.ath.bones, H = this.H;
    this.ath.root.updateMatrixWorld(true);
    [BI.footp, BI.footn].forEach((i, s) => {
      const w = this.walks[s]!, p = this.local(b[i]!.getWorldPosition(V()));
      // (Its heel, as the walk has it: where his toes point.)
      w.heel = Math.asin(clamp(-V(0, 0, 1).applyQuaternion(b[i]!.getWorldQuaternion(new THREE.Quaternion())).y, -0.3, 0.95));
      p.y = Math.max(0, p.y - ANKLE * H);
      if (dt > 0 && !w.fresh) w.v.copy(p).sub(w.at).divideScalar(dt);
      else w.v.set(0, 0, -speed);
      w.at.copy(p), (w.fresh = false);
      w.off.multiplyScalar(Math.exp(-7 * dt));
    });
  }
  private begin(r: Ride) {
    const [L, R] = this.feet, v = r.speed;
    const grip = (f: { x: number; z: number; turn: number }) => ({ ...f, y: 0 });
    if (r.state === "push") {
      this.send(R, { x: BESIDE, z: Math.min(AHEAD, 0.35 + v * 0.06), turn: -0.12 }, DOWN, "street", v, { lift: R.on === "grip" ? 0.16 : 0.32 });
      if (L.on === "grip") this.slide(L, FRONT_ON);
    }
    if (r.state === "glide" || r.state === "brake" || r.state === "grind" || r.state === "drop") {
      if (R.on !== "grip" && !(R.fly?.then === "grip")) this.send(R, grip(BACK), 0.24, "grip", v);
      if (L.on !== "grip" && !(L.fly?.then === "grip")) this.send(L, grip(FRONT), 0.24, "grip", v);
      if (L.on === "grip") this.slide(L, FRONT);
      if (R.on === "grip" && (r.state === "grind" || r.state === "drop")) this.slide(R, BACK);
    }
    if (r.state === "brake") {
      if (R.on === "grip") this.send(R, grip(TAIL), 0.22, "grip", v, { lift: 0.08 });
      // (In the middle of a push: his foot leaves the street at once, or it stays there and he goes down with it.)
      else if (R.on === "street" || R.fly?.then === "street") this.send(R, { ...TAIL, y: 0 }, 0.22, "grip", v, { lift: 0.3 });
      else if (R.fly) Object.assign(R.fly.to, { x: TAIL.x, z: TAIL.z });
    }
    if (r.state === "leave") {
      // The back foot down beside the board, as for a push; the front one comes back to the tail (during).
      this.slides = [];
      this.send(R, { x: BESIDE, z: 0.75, turn: -0.15 }, 0.24, "street", v, { lift: 0.2 });
    }
    if (r.state === "walk") for (const [k, f] of this.feet.entries()) {
      // Back into the walk: from where they are to where it has them, a little at a time.
      if (f.on === "walk" || f.fly?.then === "walk") continue;
      const at = f.on === "street" ? this.local(f.at) : f.at.clone();
      this.walks[k]!.off.copy(at).sub(this.walks[k]!.at).setY(Math.max(0, at.y - this.walks[k]!.at.y));
      (f.on = "walk"), (f.fly = null), (f.heel = 0);
    }
    if (r.state === "on") for (const [k, f] of this.feet.entries()) ((f.on = "walk"), (f.fly = null), (f.heel = 0), this.walks[k]!.off.set(0, 0, 0));
    if (r.state === "hop") {
      if (R.on === "grip") this.slide(R, TAIL, 0.1);
      // (In the middle of a push: his foot leaves the street at once, or it stays there and he goes down with it.)
      else if (R.on === "street" || R.fly?.then === "street") this.send(R, { ...TAIL, y: 0 }, 0.22, "grip", v, { lift: 0.3 });
      else if (R.fly) Object.assign(R.fly.to, { x: TAIL.x, z: TAIL.z });
    }
    if (r.state === "stand") {
      if (L.on === "grip") this.slide(L, FRONT_ON);
      if (R.on !== "street") this.send(R, { x: BESIDE, z: 0.1, turn: -0.2 }, 0.3, "street", v, { lift: 0.14 });
    }
  }
  private slides: { f: Foot; from: { x: number; z: number; turn: number }; to: { x: number; z: number; turn: number }; t: number; T: number }[] = [];
  /** On the spot on the grip: he turns his foot on its ball, or shuffles it along. */
  private slide(f: Foot, to: { x: number; z: number; turn: number }, T = 0.2) {
    this.slides = this.slides.filter((o) => o.f !== f);
    this.slides.push({ f, from: { x: f.at.x, z: f.at.z, turn: f.turn }, to, t: 0, T });
  }
  private during(r: Ride, first: boolean) {
    const [L, R] = this.feet, { t } = r;
    for (const s of [...this.slides]) {
      s.t += first ? 0 : this.dt;
      const k = ease(0, s.T, s.t);
      if (s.f.on === "grip") (s.f.at.set(mix(s.from.x, s.to.x, k), 0, mix(s.from.z, s.to.z, k)), (s.f.turn = mix(s.from.turn, s.to.turn, k)));
      if (k >= 1 || s.f.on !== "grip") this.slides = this.slides.filter((o) => o !== s);
    }
    if (r.state === "hop") {
      const has = (f: Foot) => this.slides.some((o) => o.f === f);
      if (L.on === "grip" && t < 0.16 && !has(L) && L.at.z > 0.6) this.slide(L, { x: 0.12, z: 0.42, turn: -1.05 }, 0.12);
      if (L.on === "grip" && t > HOP.pop + 0.02 && t < 0.52 && !has(L) && L.at.z < 0.8) this.slide(L, FRONT, 0.22);
      if (R.on === "grip" && t > 0.54 && !has(R) && R.at.z < BACK.z - 0.1) this.slide(R, BACK, 0.22);
    }
    if (r.state === "on") {
      const v = r.speed;
      if (L.on === "walk" && t >= STEPS[0]) this.send(L, { ...FRONT_ON, y: 0 }, 0.62 - STEPS[0], "grip", v, { lift: 0.5 });
      if (R.on === "walk" && t >= STEPS[1]) {
        const w = this.walks[1]!;
        // (It is down: then it stays there and he rolls away from it. It is up: then it comes down once more, beside the board.)
        if (w.at.y < 0.12 && w.v.z < -0.4 * v) ((R.on = "street"), this.world(w.at.clone().setY(0), R.at), (R.turn = this.ath.root.rotation.y));
        else this.send(R, { x: -0.62, z: 0.55 + v * 0.03, turn: 0 }, 0.17, "street", v, { lift: 0.12 });
      }
      if (R.on === "street") {
        const z = this.local(R.at).z;
        R.heel = 0.95 * ease(0.1, -1.9, z);
        // (At a run it is far behind before the other one stands: then he leaps on, both in the air for a moment.)
        if ((L.on === "grip" && t > 0.76) || (z < -1.35 && (L.on === "grip" || L.fly?.then === "grip"))) this.send(R, { ...BACK, y: 0 }, Math.max(0.2, LASTS.on - t), "grip", v, { lift: 0.4 });
      }
      if (L.on === "grip" && t > 0.76 && !this.slides.length && L.turn > FRONT.turn + 0.1) this.slide(L, FRONT);
    }
    if (r.state === "leave") {
      if (L.on === "grip" && L.at.z > 0 && t >= 0.16) this.send(L, { x: 0.02, y: 0, z: -1.34, turn: -0.35 }, 0.26, "grip", r.speed, { lift: 0.2 });
      if (L.on === "grip" && L.at.z < 0 && t >= 0.55) this.send(L, { x: 0, z: 0, turn: 0 }, 0.3, "walk", r.speed, { lift: 0.3 });
      if (R.on === "street") {
        const z = this.local(R.at).z;
        R.heel = 0.95 * ease(-0.2, -1.8, z);
        if ((z < -1.15 && t > 0.6) || t > 0.78) this.send(R, { x: 0, z: 0, turn: 0 }, 0.3, "walk", r.speed, { lift: 0.28 });
      }
    }
    if (r.state === "push") {
      // On the street its heel comes up as he rolls away from it; then it follows through behind him, and comes home.
      if (R.on === "street") {
        const z = this.local(R.at).z;
        R.heel = 0.95 * ease(0.1, -1.9, z);
        if (!r.touch && t > DOWN + 0.04) this.send(R, { ...BACK, y: 0 }, 0.4, "grip", r.speed, { lift: 0.42 });
      }
    }
  }

  // ── the board ─────────────────────────────────────────────────────────────
  private tips(r: Ride, dt: number) {
    const e = (w: number) => 1 - Math.exp(-w * dt);
    this.roll += (clamp(r.lean * 0.62, -0.24, 0.24) * (r.state === "walk" ? 0 : 1) - this.roll) * e(14);
    // (The tail touches the ground at about twelve degrees.)
    const { position: here, rotation: { y: way } } = this.ath.root, axle = (s: number) => this.ground(here.x + Math.sin(way) * BOARD.axle * s, here.z + Math.cos(way) * BOARD.axle * s) - here.y;
    const [fore, aft] = r.state === "walk" ? [0, 0] : [axle(1), axle(-1)];
    // (A wheel climbs a kerb in a moment, not in none.)
    this.ridge += ((fore + aft) / 2 - this.ridge) * e(38), this.slope += (Math.atan2(fore - aft, 2 * BOARD.axle) - this.slope) * e(38);
    // His hips stay where they were while the board goes up or down under him, and come after: his knees take it.
    const jump = here.y + this.ridge - this.stood;
    this.stood = here.y + this.ridge;
    if (Math.abs(jump) < 1.5 && r.state !== "walk") this.give -= jump * 0.85;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 240) {
      const q = Math.min(left, 1 / 240), w = 9;
      this.gives += (-w * w * this.give - 2 * 0.6 * w * this.gives) * q;
      this.give += this.gives * q;
    }
    const up = r.state === "brake" ? 0.215 * ease(0.14, 0.34, r.t) : 0;
    this.pitch += (up - this.pitch) * e(20);
    const { position: o, rotation: { y: h } } = this.ath.root, yaw = new THREE.Quaternion().setFromAxisAngle(Y, h);
    // As he has it under his arm: with his hips, a moment late.
    const hips = this.local(this.ath.bones[0]!.getWorldPosition(V()));
    this.bob += (hips.y - 0.55 * this.H - this.bob) * e(16);
    const under = V(UNDER.at.x + hips.x * 0.7, UNDER.at.y + this.bob, UNDER.at.z + hips.z * 0.6), at = V(), turn = new THREE.Quaternion();
    this.ahead = 0;
    if (r.state === "walk") (at.copy(under), turn.copy(UNDER.turn));
    else if (r.state === "on") {
      // Round and down before him, let go a foot and a half up, and it rolls on under its own way while he comes after it.
      const k = ease(0, LET, r.t), fall = clamp((r.t - LET) / (LANDS - LET), 0, 1), up = 1.25;
      this.ahead = LAID.z * (1 - ease(LANDS, 0.98, r.t));
      at.lerpVectors(under, V(LAID.x, up, LAID.z), k), (at.x += 0.35 * Math.sin(Math.PI * k));
      if (r.t >= LET) at.set(LAID.x * (1 - ease(LANDS, 0.8, r.t)), up * (1 - fall * fall), r.t < LANDS ? LAID.z : this.ahead);
      if (r.t > LANDS) at.y = 0.07 * bump(LANDS, LANDS + 0.05, LANDS + 0.12, r.t);
      turn.slerpQuaternions(UNDER.turn, FLAT, ease(0.02, LET + 0.05, r.t));
    } else if (r.state === "leave" && r.t > 0.4) {
      // The tail goes down under his foot and the nose comes up, on the end of the tail; then it is his, and under his arm.
      const up = 1.34 * ease(0.4, 0.7, r.t), k = ease(0.62, LASTS.leave, r.t);
      turn.setFromAxisAngle(X, -up);
      // (Whatever is lowest stands on the ground: the wheels at first, the tail's end from then on.)
      const low = [TAILEND, V(0, 0, -BOARD.axle), V(0, 0, BOARD.axle)].map((q) => q.clone().applyQuaternion(turn).y);
      at.set(0, -Math.min(...low), TAILEND.z - TAILEND.clone().applyQuaternion(turn).z);
      at.x += 0.95 * ease(0.45, 0.7, r.t);
      at.lerp(under, k), (at.y += 0.12 * Math.sin(Math.PI * k));
      turn.slerp(UNDER.turn, k);
    }
    const rose = this.rise;
    this.rise = 0;
    this.over = [0, 0];
    let flip = 0;
    if (r.state === "hop") {
      const t = r.t - HOP.pop + 0.14, high = r.high ?? hopHeight(r.t), from = Math.max(0, high - hopHeight(r.t)), kick = r.trick === "kickflip";
      // The nose up as the tail hits, level under him at the top, a little down before it lands.
      const nose = 0.52 * bump(0.05, 0.19, 0.42, t) - 0.07 * bump(0.45, 0.62, 0.79, t);
      turn.multiply(new THREE.Quaternion().setFromAxisAngle(X, -nose));
      const low = Math.min(...[TAILEND, V(0, 0, -BOARD.axle), V(0, 0, BOARD.axle)].map((q) => q.clone().applyQuaternion(turn).y));
      at.y += high - low;
      this.rise = from + (high - from) * 0.74;
      if (kick) {
        // Off the heel side of the nose with the front foot; once round, while both feet wait over it; and caught.
        flip = 2 * Math.PI * (0.35 * clamp((t - 0.2) / 0.36, 0, 1) + 0.65 * ease(0.17, 0.6, t));
        const off_ = bump(0.16, 0.34, 0.64, t);
        this.over = [0.62 * off_, 0.5 * bump(0.2, 0.38, 0.62, t)];
        this.flick = bump(0.17, 0.3, 0.52, t);
      } else this.flick = 0;
    }
    if (r.state === "grind" || r.state === "drop") {
      const high = r.high ?? 0;
      // (Steel on steel: it hums under him.)
      at.y += high + (r.state === "grind" ? 0.01 * Math.sin(this.clock * 95) : 0);
      // His hips come after it: in the hop his knees were at his chest.
      this.rise = high + (rose - high) * Math.exp(-11 * dt);
      if (r.state === "drop") turn.multiply(new THREE.Quaternion().setFromAxisAngle(X, 0.1 * ease(0, 0.12, r.t)));
    }
    // (Down off an edge: he goes into his knees.)
    if (this.fell && r.state !== "drop" && r.state !== "hop" && r.state !== "grind") this.gives -= 4.5;
    this.fell = r.state === "drop";
    if (r.state !== "walk" && !(r.state === "leave" && r.t > 0.4)) (at.y += this.ridge), turn.multiply(new THREE.Quaternion().setFromAxisAngle(X, -this.slope));
    this.board.tip(this.roll, this.pitch, this.rolled, flip);
    this.board.put(at.applyAxisAngle(Y, h).add(o), turn.premultiply(yaw));
  }
  private bob = 0;
  /** His left arm: round the board as long as it is his. */
  private carries(r: Ride, dt: number) {
    const { ath, H } = this, want = r.state === "walk" ? 1 : r.state === "on" ? 1 - ease(LET - 0.03, LET + 0.12, r.t) : r.state === "leave" ? ease(0.52, 0.7, r.t) : 0;
    this.holds += (want - this.holds) * (1 - Math.exp(-30 * dt));
    if (this.holds < 0.01) return void (ath.shape[0] = "easy");
    ath.root.updateMatrixWorld(true);
    // By the nose as it comes up; then by its lower edge, his fingers under it, his arm long.
    const nose = r.state === "leave" ? 1 - ease(0.64, 0.92, r.t) : 0, laid = r.state === "on" ? ease(0, LET, r.t) : 0;
    const hold = this.board.root.localToWorld(V(-0.4, BOARD.top - 0.05, 0.05).lerp(V(-0.05, BOARD.top + 0.02, 1.5), nose));
    const q = new THREE.Quaternion().setFromAxisAngle(Y, ath.root.rotation.y), m = H / 6.5;
    const along = V(mix(-0.22, 0.1, laid), -0.92, 0.3).applyQuaternion(q).normalize(), palm = V(-1, 0, mix(0, -0.5, laid)).applyAxisAngle(Y, ASWING * 0.8 * (1 - laid) * (1 - nose)).applyQuaternion(q);
    // (The wrist: a palm's length up from what his fingers hold.)
    const wrist = hold.addScaledVector(along, -0.36 * m).add(V(mix(0.17, -0.04, laid), 0, 0).applyQuaternion(q).multiplyScalar(m));
    this.reach(0, wrist, V(0.8, 0.1, -0.9).applyQuaternion(q), this.holds);
    const b = ath.bones[BI.handp]!, turn = basis(along, palm, new THREE.Quaternion()).multiply(basis(HAND.along, HAND.palm, new THREE.Quaternion()).invert());
    const up = b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
    b.quaternion.slerp(up.multiply(turn), this.holds);
    b.updateMatrixWorld(true);
    // His fingers close as he has it, and open as he lets go.
    ath.shape[0] = this.holds > 0.6 ? "fist" : "easy";
  }
  /** One arm to a place, from wherever it hangs now. */
  private reach(s: 0 | 1, hand: THREE.Vector3, elbow: THREE.Vector3, k: number) {
    const b = this.ath.bones, a = s ? BI.armn : BI.armp, rest = this.rest[s]!, was = [a, a + 1].map((i) => b[i]!.getWorldQuaternion(new THREE.Quaternion())), up = b[a]!.parent!.getWorldQuaternion(new THREE.Quaternion());
    const [q1, q2] = [new THREE.Quaternion(), new THREE.Quaternion()];
    this.limb(b[a]!.getWorldPosition(V()), hand, elbow, rest.long[2]!, rest.long[3]!, rest.arm, rest.fore, rest.n, q1, q2);
    q1.slerpQuaternions(was[0]!, q1.clone(), k), q2.slerpQuaternions(was[1]!, q2.clone(), k);
    b[a]!.quaternion.copy(up.invert()).multiply(q1);
    b[a + 1]!.quaternion.copy(q1.clone().invert()).multiply(q2);
    for (const i of [a + 2, a + 3]) b[i]!.quaternion.slerp(new THREE.Quaternion(), k);
    b[a]!.updateMatrixWorld(true);
  }
  /** A place on the grip, as the board is tipped just now. */
  private grip(x: number, z: number, out: THREE.Vector3) {
    return this.board.deck.localToWorld(out.set(x, gripAt(x, z), z));
  }

  // ── all of it onto his bones ──────────────────────────────────────────────
  private readonly W = Array.from({ length: 25 }, () => new THREE.Quaternion());
  private puts(r: Ride, k: number, L: Foot, R: Foot, H: number, ath: Athlete) {
    const { bones, root } = ath, { now: p, W, rest } = this, h = root.rotation.y;
    root.updateMatrixWorld(true);
    // As the walk has him, for as much of it as is left.
    const wq = bones.slice(0, 25).map((b) => b.getWorldQuaternion(new THREE.Quaternion())), hips0 = bones[0]!.getWorldPosition(V());
    const wf = [BI.footp, BI.footn].map((i) => bones[i]!.getWorldPosition(V()));
    const lean = r.state === "walk" ? 0 : clamp(r.lean, -0.45, 0.45);
    const turned = (turn: number, bow: number, tip: number, out: THREE.Quaternion) => out.setFromAxisAngle(V(0, 0, 1), -lean * 0.8).premultiply(new THREE.Quaternion().setFromAxisAngle(Y, h)).multiply(new THREE.Quaternion().setFromAxisAngle(Y, turn)).multiply(new THREE.Quaternion().setFromAxisAngle(X, bow)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -tip));
    turned(p.hipTurn, p.hipBow, p.hipTip, W[0]!);
    turned(p.turn, p.bow, p.tip, W[2]!);
    W[1]!.slerpQuaternions(W[0]!, W[2]!, 0.5);
    // His head: along the way, into the curve, level whatever his back does.
    const a = this.aside, calm = this.free > 1.4 && Math.abs(r.lean) < 0.09;
    if (this.clock > a.until) {
      // (Something at the side of the street, for a second; then the way again, for longer.)
      a.n++;
      const some = ((Math.imul(a.n * 31 + 7, 2246822519) >>> 9) & 1023) / 1023;
      a.to = a.to === 0 ? (some > 0.45 ? -1 : 1) * (0.45 + 0.35 * some) : 0;
      a.until = this.clock + (a.to ? 0.8 + 0.7 * some : 1.1 + 1.6 * some);
    }
    this.look += (clamp(r.lean * 1.3, -0.55, 0.55) + (calm ? a.to : 0) - this.look) * (1 - Math.exp(-(calm ? 5.5 : 8) * this.dt));
    const head = new THREE.Quaternion().setFromAxisAngle(Y, h + this.look - 0.05).multiply(new THREE.Quaternion().setFromAxisAngle(X, 0.06)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -lean * 0.3));
    W[4]!.slerpQuaternions(W[2]!, head, 0.94);
    W[3]!.slerpQuaternions(W[2]!, head, 0.45);
    // The feet as they stand, and where his ankles are then.
    const ank = [V(), V()], fq = [new THREE.Quaternion(), new THREE.Quaternion()];
    [L, R].forEach((f, s) => {
      if (f.on === "walk") return void (ank[s]!.copy(wf[s]!).add(this.walks[s]!.off.clone().applyAxisAngle(Y, h)), fq[s]!.copy(wq[s ? BI.footn : BI.footp]!));
      const sole = V(), q = fq[s]!;
      if (f.on === "street") (sole.copy(f.at), q.setFromAxisAngle(Y, f.turn));
      else {
        const flat = new THREE.Quaternion().setFromAxisAngle(Y, h + f.turn);
        const deckQ = this.board.deck.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromAxisAngle(Y, f.turn));
        // (Over the kick the foot lies along it.)
        if (Math.abs(f.at.z) > 1.12) deckQ.premultiply(new THREE.Quaternion().setFromAxisAngle(V(Math.cos(h), 0, -Math.sin(h)), (f.at.z > 0 ? -1 : 1) * 0.16));
        if (f.on === "grip") {
          this.grip(f.at.x, f.at.z, sole), q.copy(deckQ);
          if (this.over[s]) sole.add(V(s ? 0 : 0.42 * this.flick, this.over[s]!, s ? 0 : 0.3 * this.flick).applyAxisAngle(Y, h));
        }
        else {
          // In the air: between what it left and what it goes to.
          const over = f.over;
          const [g, w] = [this.grip(f.at.x, clamp(f.at.z - this.ahead, -1.5, 1.5), V()), this.world(f.at)];
          sole.copy(w).setY(mix(root.position.y, g.y, over) + f.at.y);
          q.slerpQuaternions(flat, deckQ, over);
        }
      }
      // The heel up: about the ball of his foot, which stays.
      const ball = V(0, 0, BALL * H).applyQuaternion(q).add(sole);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(X, f.heel));
      ank[s]!.copy(ball).add(V(0, ANKLE * H, -BALL * H).applyQuaternion(q));
    });
    // (Taken over from the walk, or handed back: what lies between how he was seen last and how he should be now goes away softly, not at once.)
    const home = root.getWorldQuaternion(new THREE.Quaternion()).invert();
    [L, R].forEach((f, s) => {
      const g = this.gap[s]!, mine = f.on !== "walk", at = this.local(ank[s]!), q = home.clone().multiply(fq[s]!);
      if (g.mine !== mine) {
        if (g.known) (g.at.copy(g.lastAt).sub(at), g.q.copy(g.lastQ).multiply(q.clone().invert()));
        g.mine = mine;
      }
      const e = Math.exp(-13 * this.dt);
      g.at.multiplyScalar(e), g.q.slerp(new THREE.Quaternion(), 1 - e);
      at.add(g.at), q.premultiply(g.q);
      g.lastAt.copy(at), g.lastQ.copy(q), (g.known = true);
      this.world(at, ank[s]!), fq[s]!.copy(home).invert().multiply(q);
    });
    // His hips: where they are asked, leaned over with him; and never higher than both legs reach.
    const hip = V(p.hipX * H, p.hipY * H, p.hipZ * H).applyAxisAngle(V(0, 0, 1), -lean);
    this.world(hip, hip).setY(hip.y + this.ridge + clamp(this.give, -0.6, 0.6) + this.rise).lerp(hips0, 1 - k);
    for (const i of [0, 1, 2, 3, 4]) W[i]!.slerp(wq[i]!, 1 - k);
    const joint = (s: number) => bones[s ? BI.thighn : BI.thighp]!.position.clone().applyQuaternion(W[0]!);
    let down = 0;
    [L, R].forEach((f, s) => {
      const j = joint(s).add(hip), long = (rest[s]!.long[0]! + rest[s]!.long[1]!) * 0.93, far = Math.hypot(j.x - ank[s]!.x, j.z - ank[s]!.z);
      const most = ank[s]!.y + Math.sqrt(Math.max(0.2, long * long - far * far));
      // (A foot in the air follows him; only one that stands holds him down.)
      if (f.on === "street" || f.on === "grip") down = Math.max(down, j.y - most);
    });
    // (They have weight: down where a leg needs it, and up again out of it like a spring, not at once.)
    for (let left = Math.min(this.dt, 0.1); left > 1e-6; left -= 1 / 240) {
      const q = Math.min(left, 1 / 240), w = down > this.sunk ? 34 : 13;
      this.sinks += (w * w * (down - this.sunk) - 2 * w * this.sinks) * q;
      this.sunk += this.sinks * q;
    }
    hip.y -= Math.max(this.sunk, down - 0.12);
    // ── bones ──
    const set = (i: number, parent: number) => bones[i]!.quaternion.copy(parent < 0 ? root.getWorldQuaternion(new THREE.Quaternion()) : W[parent]!).invert().multiply(W[i]!);
    bones[0]!.position.copy(root.worldToLocal(hip.clone()));
    set(0, -1), set(1, 0), set(2, 1), set(3, 2), set(4, 3);
    // Legs: his knees go where his toes point, a little apart.
    [0, 1].forEach((s) => {
      const t = s ? BI.thighn : BI.thighp, a = joint(s).add(hip), toe = V(0, 0, 1).applyQuaternion(fq[s]!).setY(0).normalize(), front = V(0, 0, 1).applyQuaternion(W[0]!);
      const knee = toe.multiplyScalar(0.75).addScaledVector(front, 0.45).add(V(s ? -0.16 : 0.16, 0, 0).applyQuaternion(W[0]!));
      this.limb(a, ank[s]!, knee, rest[s]!.long[0]!, rest[s]!.long[1]!, rest[s]!.thigh, rest[s]!.shin, X, W[t]!, W[t + 1]!);
      W[t + 2]!.copy(fq[s]!);
      // (His toes stay flat when the heel is up.)
      W[t + 3]!.copy(fq[s]!).multiply(new THREE.Quaternion().setFromAxisAngle(X, -Math.max(0, (s ? R : L).on === "walk" ? 0 : (s ? R : L).heel)));
      const toes = this.toes[s]!, f = s ? R : L;
      this.toes[s] = toes + clamp((f.on === "walk" ? 1 : 0) - toes, -7 * this.dt, 7 * this.dt);
      W[t + 3]!.slerp(wq[t + 3]!, ease(0, 1, this.toes[s]!));
      set(t, 0), set(t + 1, t), set(t + 2, t + 1), set(t + 3, t + 2);
    });
    // Arms: from the shoulders to where his hands hang, elbows out and back.
    const chest = V();
    root.updateMatrixWorld(true);
    bones[2]!.getWorldPosition(chest);
    const mid = V(0, 0.822 - 0.715, 0.012).multiplyScalar(H).applyQuaternion(W[2]!).add(chest);
    [0, 1].forEach((s) => {
      const c = s ? BI.clavn : BI.clavp, a = c + 1;
      W[c]!.copy(W[2]!);
      const from = bones[c]!.position.clone().applyQuaternion(W[2]!).add(chest).add(bones[a]!.position.clone().applyQuaternion(W[c]!));
      const hand = (s ? V(p.rx, p.ry, p.rz) : V(p.lx, p.ly, p.lz)).multiplyScalar(H);
      // (The hands keep level with the street more than with his back.)
      const frame = turned(p.turn, p.bow * 0.35, p.tip * 0.4, new THREE.Quaternion());
      hand.applyQuaternion(frame).add(mid);
      const elbow = V(s ? -0.75 : 0.75, -0.35, -0.8).applyQuaternion(frame);
      this.limb(from, hand, elbow, rest[s]!.long[2]!, rest[s]!.long[3]!, rest[s]!.arm, rest[s]!.fore, rest[s]!.n, W[a]!, W[a + 1]!);
      W[a + 2]!.copy(W[a + 1]!);
      W[a + 3]!.copy(W[a + 1]!).multiply(new THREE.Quaternion().setFromAxisAngle(X, -0.1));
      W[a + 4]!.copy(W[a + 3]!);
      for (const i of [c, a, a + 1, a + 2, a + 3, a + 4]) W[i]!.slerp(wq[i]!, 1 - k);
      set(c, 2), set(a, c), set(a + 1, a), set(a + 2, a + 1), set(a + 3, a + 2), set(a + 4, a + 3);
    });
    root.updateMatrixWorld(true);
  }
  /** Two bones from `a` to `to`, the joint between them toward `way`. (`n`: what the limb bends about as it was made.) */
  private limb(a: THREE.Vector3, to: THREE.Vector3, way: THREE.Vector3, l1: number, l2: number, d1: THREE.Vector3, d2: THREE.Vector3, n: THREE.Vector3, q1: THREE.Quaternion, q2: THREE.Quaternion) {
    const d = to.clone().sub(a), far = l1 + l2, soft = 0.07 * far, over = d.length() - (far - soft);
    // (Never quite straight, and slower the nearer to it: a knee that locks jumps out again.)
    const D = Math.max(Math.abs(l1 - l2) * 1.05, over > 0 ? far - soft * (0.06 + 0.94 * Math.exp(-over / soft)) : d.length());
    d.normalize();
    const w = way.clone().addScaledVector(d, -way.dot(d)).normalize();
    const c = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1);
    const u = d.clone().multiplyScalar(c).addScaledVector(w, Math.sqrt(1 - c * c)), f = d.clone().multiplyScalar(D).addScaledVector(u, -l1).normalize();
    // What it bends about now: across the way it points and the way its joint goes.
    const N = w.clone().cross(d).normalize();
    const [m0, m1] = [new THREE.Quaternion(), new THREE.Quaternion()];
    q1.copy(basis(u, N, m1)).multiply(basis(d1, n, m0).invert());
    q2.copy(basis(f, N, m1)).multiply(basis(d2, n, m0).invert());
  }
  /** For the check: what each foot stands on, and how far the ball of his foot is from where it should be (feet). */
  standing(): { on: Where; off: number }[] {
    return this.feet.map((f, s) => {
      if (f.on !== "street" && f.on !== "grip") return { on: f.on, off: 0 };
      const b = this.ath.bones[s ? BI.footn : BI.footp]!, H = this.H, ball = b.localToWorld(V(0, -ANKLE * H, BALL * H));
      const q = f.on === "street" ? new THREE.Quaternion().setFromAxisAngle(Y, f.turn) : this.board.deck.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromAxisAngle(Y, f.turn));
      const should = (f.on === "street" ? f.at.clone() : this.grip(f.at.x, f.at.z, V())).add(V(0, 0, BALL * H).applyQuaternion(q));
      return { on: f.on, off: ball.distanceTo(should) };
    });
  }
  /** Straight onto the board, for looking. */
  put(r: Ride) {
    const [L, R] = this.feet;
    Object.assign(L, { on: "grip", at: V(FRONT.x, 0, FRONT.z), turn: FRONT.turn, heel: 0, fly: null });
    Object.assign(R, { on: "grip", at: V(BACK.x, 0, BACK.z), turn: BACK.turn, heel: 0, fly: null });
    this.much = 1;
    this.was = r.state;
    Object.assign(this.now, this.asks(r));
    for (const p of PARTS) this.v[p] = 0;
  }
}
export { BOARD };
export type { Bend };
