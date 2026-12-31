/**
 * The players' bodies and how they move, shared by football and basketball. One modelled athlete per sport (skin, real
 * loose clothes, shoes) on a 25-joint skeleton, moved by motion capture: whole-body recordings mixed by how fast and
 * which way he is going, feet that stay where they land, and arms that bend to reach what the game puts in his hands.
 *
 * A sport's own rig still decides WHAT he does. It hands over a simple figure of the pose it wants (Drive) and how much
 * of him should follow that instead of the recording; this file turns both into one body.
 *
 * His space: +z is the way he faces, +y up, +x his left. "p" bones are his left side, "n" his right. Lengths in heights.
 */
import * as THREE from "three";
import { libraryReady, Matcher, setLibrary } from "./match";
import { BODIES, BONES, CLIPS, FILES, JOINTS, PARENT, type Move as SharedMove } from "./athlete-data";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { ARCADE, ARCADE_FILE } from "./arcade-moves-data";
import { ArcadeWalk } from "./arcade-walk";
import { likeOf, packClip } from "./packs";
import { FOOTBALL_KEEP } from "./football-data";
import { arcadeFootball, footballFile, footballRows, gaits, strideOf, strideRate, type SetMove } from "./football-set";

/** The shared moves. A sport's own come on top (AnyMove). */
export type Move = SharedMove;
export type AnyMove = SharedMove | SetMove;
export type Sport = "nba" | "nfl";
const NB = BONES.length;
const SIZE = NB * 4 + 4;
export const BI = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<(typeof BONES)[number], number>;
const J = JOINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));

// ── the files ───────────────────────────────────────────────────────────────

export interface BodyData {
  v: number;
  t: number;
  /** Heights × 30000. */
  p: Int16Array;
  /** × 20000. */
  uv: Int16Array;
  ix: Uint16Array;
  n: Int8Array;
  bi: Uint8Array;
  bw: Uint8Array;
  /** Baked shade × 200. */
  c: Uint8Array;
  /** 0 skin, 1 head, 2 jersey, 3 shorts or pants, 4 sock, 5 shoe, 6 sole (and more for football). */
  z: Uint8Array;
}
const bodies: Partial<Record<Sport, BodyData>> = {};
let moves: Int16Array | null = null;
const wait: Partial<Record<Sport, Promise<void>>> = {};

async function file(name: keyof typeof FILES): Promise<ArrayBuffer> {
  // (A line that went dead ends here, so that asking again asks anew.)
  const r = await fetch(`/rebuild-data/athlete/${name}-${FILES[name]}.bin`, { signal: AbortSignal.timeout?.(45000) ?? null });
  if (!r.ok) throw new Error(`athlete ${name} ${r.status}`);
  return r.arrayBuffer();
}
function decode(b: ArrayBuffer, sport: Sport): BodyData {
  const { v, t } = BODIES[sport];
  let o = 0;
  const cut = (n: number) => b.slice(o, (o += n));
  const d = { v, t, p: new Int16Array(cut(v * 6)), uv: new Int16Array(cut(v * 4)), ix: new Uint16Array(cut(t * 6)), n: new Int8Array(cut(v * 3)), bi: new Uint8Array(cut(v * 4)), bw: new Uint8Array(cut(v * 4)), c: new Uint8Array(cut(v)), z: new Uint8Array(cut(v)) };
  // (Football's hands are in gloves and there are 22 of them.)
  if (sport === "nba") fingerSkin(d.v, (i, k) => d.p[i * 3 + k]! / 30000, d.bi, d.bw);
  return d;
}
/** Where each move is: the shared ones, and a sport's own once its file is in. */
const table: Record<string, { n: number; o: number; loop: boolean; b?: number }> = { ...CLIPS };
/** The arcade moves (docs/arcade-style.md), in their own file: basketball loads those or the ones above, never both. */
let arcade: Int16Array | null = null;
interface Clip {
  n: number;
  o: number;
  loop: boolean;
  b?: number;
  marks?: readonly number[];
  hands?: string;
  /** Its own frames (a move from a pack: packs.ts). Otherwise they are in the one big file. */
  A?: Int16Array;
}
/** (A pack's move that isn't here is the core move it is like. Whoever picks asks packs.ts `ready` first; this is the net under that.) */
const clipOf = (id: AnyMove, arc = false): Clip => packClip(id, arc ? "nba" : "nfl") ?? (arc ? (ARCADE[id] ?? ARCADE[likeOf(id, "nba")]!) : (table[id] ?? table[likeOf(id, "nfl")]!));
/** A basketball move's frames and marks, in whichever set is in use. */
export const infoOf = (id: Move) => (arcade ? clipOf(id, true) : CLIPS[id]) as { n: number; loop?: boolean; marks?: readonly number[]; hands?: string };
/** Whether basketball's players move the arcade way. */
export const arcadeMoves = () => !!arcade;
let football = false;
/** Football's own moves, put after the shared ones. They come as changes from frame to frame with the frames that can be
 *  worked out left out (scripts/athlete/football/build.py). */
function footballMoves(b: ArrayBuffer) {
  const d = new DataView(b);
  const rows = footballRows();
  const total = Object.values(rows).reduce((s, [n]) => s + n, 0);
  const had = moves!;
  const all = new Int16Array(had.length + total * SIZE);
  all.set(had);
  let to = had.length;
  const K = FOOTBALL_KEEP;
  const now = new Int32Array(K.length * 3 + 3);
  for (const [id, [n, from, round]] of Object.entries(rows)) {
    let p: number = from;
    const kept = d.getUint8(p++);
    now.fill(0);
    let f = 0;
    for (let i = 0; i < kept; i++) {
      const was = f;
      f += d.getUint8(p++);
      const feet = d.getUint8(p++);
      for (let k = 0; k < now.length; k++) {
        let e = d.getInt8(p++);
        if (e === -128) [e, p] = [d.getInt16(p, true), p + 2];
        now[k] = now[k]! + e;
      }
      const o = to + f * SIZE;
      for (let j = 0; j < NB; j++) all[o + j * 4 + 3] = 32767;
      K.forEach((bone, j) => {
        const [x, y, z] = [now[j * 3]! / 2047, now[j * 3 + 1]! / 2047, now[j * 3 + 2]! / 2047];
        all.set([x * 32767, y * 32767, z * 32767, Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)) * 32767], o + bone * 4);
      });
      // (A long dive goes a little further than these numbers can: past the end they would come out on the other side of him.)
      for (let k = 0; k < 3; k++) all[o + NB * 4 + k] = clamp(now[K.length * 3 + k]! * 5, -32767, 32767);
      all[o + NB * 4 + 3] = feet;
      // The frames between.
      const a = to + was * SIZE;
      for (let g = was + 1; g < f; g++) {
        const u = (g - was) / (f - was);
        const m = to + g * SIZE;
        for (let j = 0; j < NB; j++) {
          const q = j * 4;
          let dot = 0;
          for (let k = 0; k < 4; k++) dot += all[a + q + k]! * all[o + q + k]!;
          const r = dot < 0 ? -u : u;
          const v = [0, 1, 2, 3].map((k) => all[a + q + k]! * (1 - u) + all[o + q + k]! * r);
          const l = 32767 / Math.hypot(...v);
          for (let k = 0; k < 4; k++) all[m + q + k] = v[k]! * l;
        }
        for (let k = 0; k < 3; k++) all[m + NB * 4 + k] = all[a + NB * 4 + k]! * (1 - u) + all[o + NB * 4 + k]! * u;
        all[m + NB * 4 + 3] = feet;
      }
    }
    table[id] = { n, o: to, loop: !!round };
    to += n * SIZE;
  }
  moves = all;
  football = true;
}
/** Downloads a sport's players. A failed try can be made again. */
export function loadAthletes(sport: Sport): Promise<void> {
  return (wait[sport] ??= (async () => {
    try {
      const own = sport === "nfl" && !football ? fetch(`/rebuild-data/athlete/${footballFile()}.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`football moves ${r.status}`)))) : null;
      const arc = sport === "nba" && arcadeOn();
      // (Neither sport's arcade men use the recordings of real running, the biggest file. Arcade football still falls back on a few shared moves.)
      const drawn = arc || (sport === "nfl" && arcadeFootball());
      const [b, m, l, f, a] = await Promise.all([bodies[sport] ? null : file(sport), moves || arc ? null : file("moves"), libraryReady() || drawn ? null : file("match"), own, arc && !arcade ? fetch(`/rebuild-data/athlete/arcade-moves-${ARCADE_FILE}.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`arcade moves ${r.status}`)))) : null]);
      if (b) bodies[sport] = decode(b, sport);
      if (a) arcade = new Int16Array(a);
      if (m && !moves) moves = new Int16Array(m);
      if (f && !football) footballMoves(f);
      if (l && !libraryReady()) setLibrary(new Int16Array(l));
    } catch (e) {
      delete wait[sport];
      throw e;
    }
  })());
}
const movesReady = (sport: Sport) => (sport === "nba" && !!arcade) || (!!moves && (libraryReady() || (sport === "nfl" && arcadeFootball())));
export const athletesReady = (sport: Sport) => movesReady(sport) && !!bodies[sport] && (sport !== "nfl" || football);
export const bodyOf = (sport: Sport) => bodies[sport]!;

// ── his build ───────────────────────────────────────────────────────────────

/** Everything against an ordinary man (1). */
export interface Build {
  shoulders: number;
  chest: number;
  waist: number;
  neck: number;
  arms: number;
  legs: number;
  /** Arm length. */
  reach: number;
}
export const PLAIN_BUILD: Build = { shoulders: 1, chest: 1, waist: 1, neck: 1, arms: 1, legs: 1, reach: 1 };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

// ── fingers ─────────────────────────────────────────────────────────────────
// Two joints a finger, under the hand's own (docs/skeleton.md). They come after the 25 and are never in a recording: a hand
// is given a shape, and eases to it.

/** Thumb first, then pointing to little finger: knuckle, middle joint and tip, from the wrist (along the fingers, away from
 *  the thumb, out of the palm; heights). */
const FINGERS = {
  /** The first bodies: fingers nearly straight and apart. */
  flat: [
    [[0.0405, -0.0225, 0.0155], [0.0545, -0.0367, 0.0283], [0.069, -0.045, 0.036]],
    [[0.067, -0.0165, 0.005], [0.0895, -0.018, 0.0112], [0.115, -0.016, 0.02]],
    [[0.069, 0.002, 0.004], [0.0935, 0.0055, 0.01], [0.122, 0.006, 0.018]],
    [[0.0655, 0.0155, 0.0045], [0.0865, 0.0235, 0.0085], [0.113, 0.027, 0.017]],
    [[0.059, 0.0265, 0.005], [0.0725, 0.0335, 0.01], [0.089, 0.043, 0.016]],
  ],
  /** The modelled man (hero.ts): already curled, closer together (`relax` in scripts/athlete/hero/base.py). */
  eased: [
    [[0.0385, -0.026, 0.0185], [0.044, -0.0312, 0.034], [0.057, -0.037, 0.052]],
    [[0.067, -0.0165, 0.0055], [0.084, -0.0187, 0.013], [0.099, -0.021, 0.036]],
    [[0.069, 0.002, 0.0065], [0.0885, 0.0036, 0.0155], [0.102, 0.006, 0.04]],
    [[0.0655, 0.017, 0.0055], [0.0802, 0.0225, 0.013], [0.089, 0.026, 0.039]],
    [[0.0595, 0.0265, 0.0055], [0.063, 0.032, 0.0095], [0.068, 0.035, 0.032]],
  ],
  /** The arcade man: big hands with fat fingers (scripts/athlete/arcade/man.py, `FING` times `HB`). */
  arcade: ([
    [[0.03, -0.025, 0.012], [0.048, -0.042, 0.025], [0.064, -0.049, 0.037]],
    [[0.064, -0.0205, 0.003], [0.086, -0.0225, 0.009], [0.1, -0.023, 0.024]],
    [[0.067, -0.001, 0.003], [0.0905, -0.0005, 0.0095], [0.105, 0, 0.0255]],
    [[0.064, 0.018, 0.003], [0.085, 0.0205, 0.009], [0.0985, 0.0215, 0.0235]],
    [[0.058, 0.0345, 0.004], [0.074, 0.039, 0.0095], [0.085, 0.041, 0.021]],
  ] as [number, number, number][][]).map((f) => f.map((p) => p.map((v) => v * 1.34) as [number, number, number])),
} as const;
export type HandPose = keyof typeof FINGERS;
/** Each hand's own directions in the standing mesh: along the fingers, away from the thumb, out of the palm. */
export const HANDS = ([["handp", "fingp"], ["handn", "fingn"]] as const).map(([h, f], s) => {
  const along = J[BI[f]]!.clone().sub(J[BI[h]]!).normalize();
  const out = new THREE.Vector3(0, 0, s ? 1 : -1).cross(along).normalize();
  const wide = along.clone().cross(out).multiplyScalar(s ? -1 : 1);
  return { hand: BI[h] as number, fing: BI[f] as number, along, out, wide };
});
interface Digit {
  side: 0 | 1;
  finger: number;
  joint: number;
  /** The joint it hangs from, and where it is in the standing mesh. */
  on: number;
  at: THREE.Vector3;
  tip: THREE.Vector3;
  /** What it bends about, and what it spreads about. */
  bend: THREE.Vector3;
  wide: THREE.Vector3;
  /** How far it is bent already in the standing mesh, against the joint before it. */
  bent: number;
}
const digitsOf = (pose: HandPose): Digit[] => HANDS.flatMap((h, s) =>
  FINGERS[pose].flatMap((f, finger) => {
    // Fingers close toward the palm; the thumb closes across it.
    const to = finger ? h.out : h.wide.clone().multiplyScalar(0.8).addScaledVector(h.out, 0.6);
    const p = f.map(([a, w, o]) => J[h.hand]!.clone().addScaledVector(h.along, a).addScaledVector(h.wide, w).addScaledVector(h.out, o));
    return [0, 1].map((joint) => {
      const d = p[joint + 1]!.clone().sub(p[joint]!).normalize();
      const toward = (i: number) => Math.asin(clamp(p[i + 1]!.clone().sub(p[i]!).normalize().dot(to), -1, 1));
      return { side: s as 0 | 1, finger, joint, on: joint ? NB + s * 10 + finger * 2 : finger ? h.fing : h.hand, at: p[joint]!, tip: p[joint + 1]!, bend: d.clone().cross(to).normalize(), wide: h.out.clone().multiplyScalar(s ? -1 : 1), bent: toward(joint) - (joint ? toward(0) : 0) };
    });
  }),
);
const DIGITS: Record<HandPose, Digit[]> = { flat: digitsOf("flat"), eased: digitsOf("eased"), arcade: digitsOf("arcade") };
/** Which of the 25 a joint belongs to (itself, or the hand a finger is on). */
export const hostOf = (i: number) => (i < NB ? i : HANDS[i - NB < 10 ? 0 : 1]![(i - NB) % 10 > 1 ? "fing" : "hand"]);
/** Shares a hand's corners out to its fingers. `at(i, k)` = corner i in the standing mesh, in heights. Works on any body made
 *  from the same hand; one without fingers there is left as it was. */
export function fingerSkin(v: number, at: (i: number, k: number) => number, bi: Uint8Array | Uint16Array, bw: Uint8Array, pose: HandPose = "flat") {
  const digits = DIGITS[pose];
  const q = new THREE.Vector3();
  const seg = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) => {
    const l = a.distanceTo(b);
    const t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y) + (p.z - a.z) * (b.z - a.z)) / l;
    const c = clamp(t, 0, l) / l;
    return [t, Math.hypot(p.x - mix(a.x, b.x, c), p.y - mix(a.y, b.y, c), p.z - mix(a.z, b.z, c))] as const;
  };
  for (let i = 0; i < v; i++) {
    const o = i * 4;
    for (const [s, h] of HANDS.entries()) {
      let w = 0;
      let top = -1;
      for (let k = 0; k < 4; k++) if (bw[o + k]! && (bi[o + k] === h.hand || bi[o + k] === h.fing)) [w, top] = [w + bw[o + k]!, top < 0 || bw[o + k]! > bw[o + top]! ? k : top];
      if (w < 40) continue;
      q.set(at(i, 0), at(i, 1), at(i, 2));
      let near = pose === "arcade" ? 0.022 : 0.016;
      let f = -1;
      let [t1, t2] = [0, 0];
      for (let n = 0; n < 5; n++) {
        const a = digits[s * 10 + n * 2]!;
        const b = digits[s * 10 + n * 2 + 1]!;
        const [x1, d1] = seg(q, a.at, a.tip);
        const [x2, d2] = seg(q, b.at, b.tip);
        if (Math.min(d1, d2) < near) [near, f, t1, t2] = [Math.min(d1, d2), n, d2 < d1 ? 1 : x1, x2];
      }
      if (f < 0) continue;
      const k1 = smooth((t1 + 0.007) / 0.013);
      const k2 = k1 * smooth((t2 + 0.005) / 0.01);
      if (k1 < 0.02) continue;
      const base = bi[o + top]!;
      const rest: [number, number][] = [];
      for (let k = 0; k < 4; k++) if (bw[o + k]! && bi[o + k] !== h.hand && bi[o + k] !== h.fing) rest.push([bi[o + k]!, bw[o + k]!]);
      const all: [number, number][] = [[NB + s * 10 + f * 2, w * (k1 - k2)], [NB + s * 10 + f * 2 + 1, w * k2], [base, w * (1 - k1)], ...rest.sort((a, b) => b[1] - a[1])];
      for (let k = 0; k < 4; k++) [bi[o + k], bw[o + k]] = all[k] && all[k]![1] >= 0.5 ? [all[k]![0], Math.round(all[k]![1])] : [0, 0];
      break;
    }
  }
}
/** How a hand is held: bend of the knuckle and of the middle joint for thumb … little finger, then how far they spread. */
const SHAPES = {
  easy: [0.1, 0.15, 0.26, 0.36, 0.34, 0.44, 0.42, 0.5, 0.48, 0.55, 0],
  fist: [0.45, 0.5, 0.75, 0.95, 0.85, 1.05, 0.95, 1.1, 1, 1.1, 0],
  open: [-0.15, 0, 0.02, 0.08, 0.03, 0.08, 0.04, 0.1, 0.06, 0.12, 0.6],
  point: [0.45, 0.5, 0.02, 0.05, 1, 1.1, 1, 1.1, 1, 1.1, 0],
  ball: [-0.25, 0.1, 0.04, 0.2, 0.02, 0.2, 0.05, 0.2, 0.1, 0.2, 1],
} as const;
export type HandShape = keyof typeof SHAPES;
const SPREAD = [-0.3, -0.13, -0.02, 0.09, 0.22] as const;

const isArm = (b: string) => /^(arm|fore|twist|hand|fing)/.test(b);
/** Where his joints are, for his build. */
export function jointsOf(b: Build): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  BONES.forEach((n, i) => {
    const pa = PARENT[i]!;
    if (pa < 0) return void out.push(J[i]!.clone());
    const d = J[i]!.clone().sub(J[pa]!);
    if (n.startsWith("arm")) d.x *= b.shoulders;
    else if (isArm(n)) d.multiplyScalar(b.reach);
    if (n.startsWith("thigh")) d.x *= mix(1, b.waist, 0.7);
    out.push(out[pa]!.clone().add(d));
  });
  return out;
}
/** Each bone's own stretch: thicker across, longer along. */
function stretches(b: Build): THREE.Matrix3[] {
  return BONES.map((n, i) => {
    const m = new THREE.Matrix3();
    const child = BONES.findIndex((_, k) => PARENT[k] === i);
    const around = (r: number, l: number) => {
      const u = (n.startsWith("twist") ? J[i]!.clone().sub(J[PARENT[i]!]!) : J[child < 0 ? i : child]!.clone().sub(J[i]!)).normalize();
      const k = l - r;
      return m.set(r + k * u.x * u.x, k * u.x * u.y, k * u.x * u.z, k * u.y * u.x, r + k * u.y * u.y, k * u.y * u.z, k * u.z * u.x, k * u.z * u.y, r + k * u.z * u.z);
    };
    const wide = (x: number, z = x) => m.set(x, 0, 0, 0, 1, 0, 0, 0, z);
    if (n === "hips") return wide(b.waist);
    if (n === "spine") return wide(mix(b.waist, b.chest, 0.4));
    if (n === "chest") return wide(mix(b.chest, b.shoulders, 0.4), b.chest);
    if (n === "neck") return wide(b.neck);
    if (n.startsWith("clav")) return wide(b.shoulders, mix(1, b.arms, 0.6));
    if (/^(arm|fore|twist)/.test(n)) return around(b.arms, b.reach);
    if (/^(hand|fing)/.test(n)) return wide(mix(1, b.arms, 0.35)).multiplyScalar(1);
    if (/^(thigh|shin)/.test(n)) return around(b.legs, 1);
    return m.identity();
  });
}
/** Puts a corner of the ordinary body where this build has it. */
export function shaper(b: Build): (x: number, y: number, z: number, bi: ArrayLike<number>, bw: ArrayLike<number>, at: number, out: number[]) => void {
  const to = jointsOf(b);
  const S = stretches(b);
  const v = new THREE.Vector3();
  return (x, y, z, bi, bw, at, out) => {
    let [ox, oy, oz, sum] = [0, 0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const w = bw[at + k]!;
      if (!w) continue;
      const i = hostOf(bi[at + k]!);
      v.set(x, y, z).sub(J[i]!).applyMatrix3(S[i]!).add(to[i]!);
      ox += v.x * w;
      oy += v.y * w;
      oz += v.z * w;
      sum += w;
    }
    out[0] = ox / sum;
    out[1] = oy / sum;
    out[2] = oz / sum;
  };
}

// ── standing with his arms down ─────────────────────────────────────────────
// Gear, faces and tattoos were made for a man standing straight with his arms at his sides. These take a corner of the
// mesh (arms out, feet apart) to that pose and back.

const DOWN = new THREE.Vector3(0, -1, 0);
export const dirOf = (from: number, to: number) => J[to]!.clone().sub(J[from]!).normalize();
/** Turns the mesh's limb to hang straight down (or the foot to point straight ahead). */
export const STRAIGHT: THREE.Quaternion[] = BONES.map((n, i) => {
  const q = new THREE.Quaternion();
  const s = n.slice(-1);
  const to = { arm: "fore", fore: "hand", twist: "hand", hand: "fing", thigh: "shin", shin: "foot" }[n.slice(0, -1)];
  if (to) return q.setFromUnitVectors(dirOf(n.startsWith("twist") ? BI[`fore${s}` as "forep"] : i, BI[`${to}${s}` as "forep"]), DOWN);
  if (n.startsWith("fing")) return q.setFromUnitVectors(dirOf(i - 1, i), DOWN);
  if (/^(foot|toe)/.test(n)) {
    const d = dirOf(BI[`foot${s}` as "footp"], BI[`toe${s}` as "toep"]).setY(0).normalize();
    return q.setFromUnitVectors(d, new THREE.Vector3(0, 0, 1));
  }
  return q;
});
const HEAD_BIG = 1.07;
const stand: THREE.Matrix4[] = (() => {
  const at: THREE.Vector3[] = [];
  return BONES.map((n, i) => {
    const pa = PARENT[i]!;
    const p = pa < 0 ? J[i]!.clone() : J[i]!.clone().sub(J[pa]!).applyQuaternion(STRAIGHT[pa]!).add(at[pa]!);
    const sd = n.endsWith("p") ? 1 : -1;
    if (/^arm/.test(n)) p.set(sd * 0.133, 0.808, 0);
    if (/^thigh/.test(n)) p.x = sd * 0.05;
    at.push(p);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(STRAIGHT[i]!);
    if (n === "head") {
      // (The head is a little bigger than the one the hats were fitted to.)
      const k = 1 / HEAD_BIG;
      return new THREE.Matrix4().makeScale(k, k, k).setPosition(0, 0.848 * (1 - k), 0);
    }
    return m.setPosition(p.sub(J[i]!.clone().applyQuaternion(STRAIGHT[i]!)));
  });
})();
const _M = new THREE.Matrix4();
const _v = new THREE.Vector3();
function blend(bi: ArrayLike<number>, bw: ArrayLike<number>, at: number) {
  const e = _M.elements.fill(0);
  let sum = 0;
  for (let k = 0; k < 4; k++) sum += bw[at + k]!;
  for (let k = 0; k < 4; k++) {
    const w = bw[at + k]! / (sum || 1);
    if (!w) continue;
    const s = stand[hostOf(bi[at + k]!)]!.elements;
    for (let q = 0; q < 16; q++) e[q] = e[q]! + s[q]! * w;
  }
  return _M;
}
export function toStanding(x: number, y: number, z: number, bi: ArrayLike<number>, bw: ArrayLike<number>, at: number, out: number[], dir = false) {
  const m = blend(bi, bw, at);
  _v.set(x, y, z);
  if (dir) _v.transformDirection(m);
  else _v.applyMatrix4(m);
  _v.toArray(out);
}
export function fromStanding(x: number, y: number, z: number, bi: ArrayLike<number>, bw: ArrayLike<number>, at: number, out: number[], dir = false) {
  const m = blend(bi, bw, at).invert();
  _v.set(x, y, z);
  if (dir) _v.transformDirection(m);
  else _v.applyMatrix4(m);
  _v.toArray(out);
}

// ── the recordings ──────────────────────────────────────────────────────────

/** For a mirrored man: which bone each bone is read from. */
const SWAP = BONES.map((n, i) => (i < 5 ? i : BI[`${n.slice(0, -1)}${n.endsWith("p") ? "n" : "p"}` as "armp"]));
/** Rotations (4 a bone), then hips x y z, then how planted each foot is (two numbers). */
const POSE = NB * 4 + 5;

/** Adds `w` of a move at `u` (0…1) into a pose. `ref` keeps rotations on the same side so they average. */
function add(out: Float32Array, id: AnyMove, u: number, w: number, mirror: boolean, arc = false) {
  const c = clipOf(id, arc);
  const A = c.A ?? (arc ? arcade : moves)!;
  let i: number;
  let j: number;
  let f: number;
  if (c.loop) {
    const p = ((((u + (mirror ? 0.5 : 0)) % 1) + 1) % 1) * c.n;
    i = Math.min(c.n - 1, Math.floor(p));
    f = p - i;
    j = (i + 1) % c.n;
  } else {
    const p = clamp(u, 0, 1) * (c.n - 1);
    i = Math.floor(p);
    f = p - i;
    j = Math.min(c.n - 1, i + 1);
  }
  const a = c.o + i * SIZE;
  const b = c.o + j * SIZE;
  const k0 = (w * (1 - f)) / 32767;
  const k1 = (w * f) / 32767;
  for (let n = 0; n < NB; n++) {
    const s = (mirror ? SWAP[n]! : n) * 4;
    const o = n * 4;
    let dot = 0;
    for (let q = 0; q < 4; q++) dot += A[a + s + q]! * A[b + s + q]!;
    const t = dot < 0 ? -k1 : k1;
    let x = A[a + s]! * k0 + A[b + s]! * t;
    let y = A[a + s + 1]! * k0 + A[b + s + 1]! * t;
    let z = A[a + s + 2]! * k0 + A[b + s + 2]! * t;
    let r = A[a + s + 3]! * k0 + A[b + s + 3]! * t;
    if (mirror) [y, z] = [-y, -z];
    if (x * out[o]! + y * out[o + 1]! + z * out[o + 2]! + r * out[o + 3]! < 0) [x, y, z, r] = [-x, -y, -z, -r];
    out[o] = out[o]! + x;
    out[o + 1] = out[o + 1]! + y;
    out[o + 2] = out[o + 2]! + z;
    out[o + 3] = out[o + 3]! + r;
  }
  const h = NB * 4;
  for (let q = 0; q < 3; q++) out[h + q] = out[h + q]! + ((mirror && q === 0 ? -1 : 1) * w * (A[a + h + q]! * (1 - f) + A[b + h + q]! * f)) / 10000;
  const bits = A[(f < 0.5 ? a : b) + h + 3]!;
  const [p1, n1] = [bits & 1, (bits >> 1) & 1];
  out[h + 3] = out[h + 3]! + w * (mirror ? n1 : p1);
  out[h + 4] = out[h + 4]! + w * (mirror ? p1 : n1);
}
/** Seconds a move lasts as recorded. */
export const lengthOf = (id: AnyMove, arc = false) => (clipOf(id, arc).loop ? clipOf(id, arc).n : clipOf(id, arc).n - 1) / 30;
const _one = new Float32Array(POSE);
const _cut = new Float32Array(POSE);
/** Moves a whole pose to other ground (left, ahead, turn to his left), or back. */
function shift(P: Float32Array, [x, z, yaw]: readonly [number, number, number], back: boolean) {
  const h = NB * 4;
  _q.setFromAxisAngle(UP, back ? -yaw : yaw);
  _q2.set(P[0]!, P[1]!, P[2]!, P[3]!).premultiply(_q).toArray(P, 0);
  _a.set(P[h]! - (back ? x : 0), 0, P[h + 2]! - (back ? z : 0)).applyQuaternion(_q);
  [P[h], P[h + 2]] = back ? [_a.x, _a.z] : [_a.x + x, _a.z + z];
}
/** `w` of pose b into pose a (a's turns need not add up to one yet). */
function blendPose(a: Float32Array, b: Float32Array, w: number, legs = w) {
  for (let i = 0; i < NB * 4; i += 4) {
    const k = i === 0 || i >= BI.thighp * 4 ? legs : w;
    if (k <= 0) continue;
    let dot = 0;
    for (let q = 0; q < 4; q++) dot += a[i + q]! * b[i + q]!;
    for (let q = 0; q < 4; q++) a[i + q] = a[i + q]! * (1 - k) + b[i + q]! * (dot < 0 ? -k : k);
  }
  for (let i = NB * 4; i < POSE; i++) a[i] = mix(a[i]!, b[i]!, legs);
}
/** The same for a move made whole: a smooth curve through four of its frames, so a fast arm goes round and not in straight lines. */
function addSmooth(out: Float32Array, id: AnyMove, u: number, mirror: boolean, arc = false) {
  const last = clipOf(id, arc).n - 1;
  const p = clamp(u, 0, 1) * last;
  const i = Math.min(last - 1, Math.floor(p));
  const f = p - i;
  const g = 1 - f;
  add(out, id, i / last, (3 * f * f * f - 6 * f * f + 4) / 6, mirror, arc);
  add(out, id, (i + 1) / last, (3 * g * g * g - 6 * g * g + 4) / 6, mirror, arc);
  add(out, id, Math.max(0, i - 1) / last, (g * g * g) / 6, mirror, arc);
  add(out, id, Math.min(last, i + 2) / last, (f * f * f) / 6, mirror, arc);
}
let fist: [Float32Array, Float32Array] | null = null;
/** Hands at ease and hands closed (the library has no fingers). */
const fists = () => (fist ??= ([["stand"], ["run"]] as const).map(([id]) => {
  const p = new Float32Array(POSE);
  add(p, id, 0, 1, false);
  return p;
}) as [Float32Array, Float32Array]);

/** A thick part of him: on which joint, from where, which way and how far it runs, and how thick it is across and through at
 *  each end (that joint's own space, heights). Measured from the arcade body (scripts/athlete/bar.ts). */
type Solid = { on: number; at: THREE.Vector3; up: THREE.Vector3; long: number; x: readonly [number, number]; z: readonly [number, number] }[];
/** Each arm in the standing mesh: along the forearm, out of the palm, across it, and which way round is toward the palm. */
const WRIST = HANDS.map((h) => {
  const fore = J[h.hand]!.clone().sub(J[h.hand - 2]!).normalize();
  const wide = h.along.clone().cross(h.out).normalize();
  return { fore, palm: h.out, wide, sign: Math.sign(wide.clone().cross(h.along).dot(h.out)) };
});
const _wr: [number, number, number] = [0, 0, 0];
/** How a hand sits on its forearm (radians): twisted, bent (toward the palm is +), and to the side. */
export function wristOf(s: 0 | 1, q: THREE.Quaternion, out: [number, number, number]) {
  const W = WRIST[s]!;
  const tw = 2 * Math.atan2(q.x * W.fore.x + q.y * W.fore.y + q.z * W.fore.z, q.w);
  out[0] = Math.atan2(Math.sin(tw), Math.cos(tw));
  // What is left once it is untwisted, as a turn about an axis.
  _q2.setFromAxisAngle(W.fore, -out[0]).multiply(q);
  if (_q2.w < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w);
  const n = Math.hypot(_q2.x, _q2.y, _q2.z);
  const a = n < 1e-7 ? 0 : (2 * Math.atan2(n, _q2.w)) / n;
  out[1] = (_q2.x * W.wide.x + _q2.y * W.wide.y + _q2.z * W.wide.z) * a * W.sign;
  out[2] = (_q2.x * W.palm.x + _q2.y * W.palm.y + _q2.z * W.palm.z) * a;
}
/** Past this many degrees (either way) only a quarter of it counts. */
const ease2 = (x: number, back: number, on: number) => {
  const m = ((x < 0 ? back : on) * Math.PI) / 180;
  return Math.abs(x) <= m ? x : Math.sign(x) * (m + (Math.abs(x) - m) * 0.25);
};
/** How far the middle of a hand is from what it lies on. */
const HAND_IN = 0.012;
function solidOf(b: Build, pads: boolean): Solid {
  const at = jointsOf(b);
  const leg = pads ? ([0.078, 0.06] as const) : ([0.083, 0.088] as const);
  const [w, d] = pads ? [0.142, 0.088] : [0.132, 0.086];
  const thighs = [BI.thighp, BI.thighn].map((on) => {
    const up = at[on + 1]!.clone().sub(at[on]!);
    const long = up.length();
    const r = [leg[0] * b.legs, leg[1] * b.legs] as const;
    return { on, at: new THREE.Vector3(), up: up.divideScalar(long), long, x: r, z: r };
  });
  const Y = new THREE.Vector3(0, 1, 0);
  return [
    ...thighs,
    { on: BI.hips, at: new THREE.Vector3(0, 0, 0), up: Y, long: 0.09, x: [0.128 * b.waist, 0.122 * b.waist], z: [0.08 * b.waist, 0.076 * b.waist] },
    { on: BI.chest, at: new THREE.Vector3(0, -0.03, 0.005), up: Y, long: 0.12, x: [w * 0.92 * b.chest, w * b.chest], z: [d * 0.95 * b.chest, d * b.chest] },
    pads ? { on: BI.head, at: new THREE.Vector3(0, 0.055, 0.004), up: Y, long: 0.02, x: [0.083, 0.083], z: [0.086, 0.086] } : { on: BI.head, at: new THREE.Vector3(0, 0.04, 0.014), up: Y, long: 0.035, x: [0.064, 0.064], z: [0.072, 0.072] },
  ];
}
const _k0 = new THREE.Vector3();
const _k1 = new THREE.Vector3();
const _k2 = new THREE.Vector3();
const _k3 = new THREE.Vector3();
const _k4 = new THREE.Vector3();
const _k5 = new THREE.Vector3();
/** How quickly a hand is eased out of him (a second). */
const OUT_FAST = 20;
const _km = new THREE.Matrix4();
const _m3 = new THREE.Matrix3();
/** How high the arcade man's hips are when he lies on the grass and his back just touches it (heights). */
const LYING = 0.113;
const NO_HANDS = [false, false] as const;

export interface Going {
  dt: number;
  /** Speed forward and to his left, heights a second, and how hard he is speeding up either way. */
  vf: number;
  vl: number;
  af: number;
  al: number;
  /** Low and square, like a defender. */
  low: boolean;
  /** Bouncing a ball. */
  ball: boolean;
  /** Basketball's own way of standing (hands ready, never quite still). */
  hoops?: boolean;
  /** Start again from here (he was moved, not walked). */
  snap: boolean;
  clock: number;
  seed: number;
  /** How far round he still has to turn to face where he wants to (radians, + = to his left), and how quickly he does. */
  turn?: number;
  rate?: number;
  /** Dribbling: the hand away from his man (1 right, −1 left). */
  safe?: number;
  /** He is drawn on ground of his own (two men in a tackle share theirs): where the game has him from there (heights), and
   *  which way he faces. */
  from?: readonly [x: number, z: number, yaw: number] | null;
  /** Football's arcade set: he gets about by the drawn strides and not the recordings ("heavy" = a lineman's). */
  arcade?: "light" | "heavy" | null;
  /** A football runner's own ways of running, by the core stride each stands in for. */
  run?: Readonly<Record<string, string>> | null;
  /** Basketball: which standing loop he settles into (or the ordinary one). */
  stand?: Move;
  /** The arcade way: which standing dribble, and how he guards and slides. */
  handle?: string;
  /** The arcade way: whose way of running (arcade-walk.ts GAITS). */
  gait?: string;
  guard?: string;
  slide?: string;
}

// ── a figure of the pose a sport wants ──────────────────────────────────────

/** Rotations of a plain figure standing straight with its arms down, in his space. */
export class Drive {
  hips = new THREE.Quaternion();
  chest = new THREE.Quaternion();
  head = new THREE.Quaternion();
  /** His left, his right. */
  arm = [new THREE.Quaternion(), new THREE.Quaternion()];
  fore = [new THREE.Quaternion(), new THREE.Quaternion()];
  hand = [new THREE.Quaternion(), new THREE.Quaternion()];
  thigh = [new THREE.Quaternion(), new THREE.Quaternion()];
  shin = [new THREE.Quaternion(), new THREE.Quaternion()];
  foot = [new THREE.Quaternion(), new THREE.Quaternion()];
  /** Where his hips are (heights). */
  at = new THREE.Vector3(0, 0.556, 0);
  /** How much of him follows this and not the recording: body and head, legs, each arm. */
  body = 0;
  look = 1;
  legs = 0;
  arms = [0, 0];
  /** Where a hand has to be (heights, in his space), and how firmly. */
  reach = [new THREE.Vector3(), new THREE.Vector3()];
  reachK = [0, 0];
}

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _qa = new THREE.Quaternion();
const _qb = new THREE.Quaternion();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _t = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Arcade football: the fastest his hips come round (radians a second). */
const HIPS = 9;
export class Athlete {
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  /** Hats and hair hang here, measured from the old neck joint. */
  readonly headAnchor = new THREE.Object3D();
  private pose = new Float32Array(POSE);
  private twist = 0;
  private lean = [0, 0];
  private one: { id: AnyMove; t: number; T: number; from: number; to: number; mirror: boolean; k: number; in: number; out: number; hold: boolean; at: number; top: boolean; far: number; /** Called off part of the way in: the most of him it still has. */ full?: number } | null = null;
  /** The shape he was in when a new move cut the last one off, and how long ago. */
  private cut: { p: Float32Array; t: number; at: readonly [number, number, number]; world: boolean } | null = null;
  /** Where he is drawn in the scene and which way that faces. */
  private spot(): readonly [number, number, number] {
    this.root.updateWorldMatrix(true, false);
    const e = this.root.matrixWorld.elements;
    return [e[12]!, e[14]!, Math.atan2(e[8]!, e[10]!)];
  }
  /** The move he is coming into is on ground of its own, and he comes into it from where he is seen, however his hips are turned (the tackles after a catch). Set with each move. */
  keeps = false;
  /** Which way round his hips come into it: as both turns stood in the last picture, and the sign between them. Null: not settled yet. */
  private round: { was: Float32Array; one: Float32Array; way: number } | null = null;
  private goesRound(p: Float32Array, one: Float32Array, dot: number): number {
    const c = this.round;
    // (The same turn can be written with either sign: each is followed from picture to picture.)
    const same = (a: Float32Array, b: Float32Array) => (a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]! + a[3]! * b[3]! < 0 ? -1 : 1);
    if (!c) return (this.round = { was: p.slice(0, 4), one: one.slice(0, 4), way: dot < 0 ? -1 : 1 }).way;
    c.way *= same(p, c.was) * same(one, c.one);
    c.was.set(p.subarray(0, 4));
    c.one.set(one.subarray(0, 4));
    return c.way;
  }
  /** The ground his move is on (Going.from), this frame. */
  private ground: readonly [number, number, number] | null = null;
  /** How much of a move his legs take part in (a passer on the run keeps running). */
  private below = 1;
  /** The finger joints, after the 25 (basketball bodies). */
  private readonly digits: THREE.Bone[] = [];
  /** Whether this skeleton has them: a body may only be tied to finger joints if it does. */
  get hasFingers() {
    return this.digits.length > 0;
  }
  private readonly curl = [new Float32Array(SHAPES.easy), new Float32Array(SHAPES.easy)] as const;
  /** What each hand is doing (his left, his right). */
  readonly shape: [HandShape, HandShape] = ["easy", "easy"];
  /** Fingers closed round something, each hand 0…1. */
  readonly grip = [0, 0];
  /** Each foot's place on the floor while it is planted (scene), and how far it is off the recording. */
  /** Arcade football: a foot that can't stay where it is any longer is picked up and put down, however fast he goes. It is never dragged. */
  private steps = false;
  private plant = [new THREE.Vector3(), new THREE.Vector3()];
  private held = [false, false];
  /** Which feet are down: 1 the right, 2 the left. */
  get feet() {
    return (this.held[0] ? 1 : 0) | (this.held[1] ? 2 : 0);
  }
  /** A small step to catch his feet up (0 = none, else how far through it), and where it began. */
  private hop = [0, 0];
  private clear = [0, 0];
  /** Where each foot was asked to be a frame ago (scene). */
  private trod = [new THREE.Vector3(), new THREE.Vector3()];
  private hopOff = [new THREE.Vector3(), new THREE.Vector3()];
  private going = 0;
  private off = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly at: THREE.Vector3[];
  /** Bends his knees and hips this much further than the recording (heights): an athlete ready to play, not a man waiting for a bus. */
  sink = 0;
  /** Shoulders thrown to one side and turned (radians), for selling a move. */
  readonly tip = [0, 0];
  private sunk = 0;
  /** How high the ground is under his shoes, against the recording (cleats, thicker soles). */
  lift = 0;
  /** How thick he is, for keeping his hands out of himself (arcade). */
  private solid: Solid | null = null;
  /** The same for an arcade football player: pads, pants and a helmet. */
  pad(build: Build) {
    this.solid = solidOf(build, true);
  }

  constructor(
    readonly H: number,
    build: Build = PLAIN_BUILD,
    /** Finger joints, for a body whose hands were made this way. */
    private readonly hands: HandPose | null = null,
    /** Moves the arcade way. */
    private readonly arc = false,
  ) {
    this.at = jointsOf(build);
    this.solid = arc ? solidOf(build, false) : null;
    BONES.forEach((_, i) => {
      const b = new THREE.Bone();
      const pa = PARENT[i]!;
      b.position.copy(this.at[i]!);
      if (pa >= 0) b.position.sub(this.at[pa]!);
      b.position.multiplyScalar(H);
      (pa < 0 ? this.root : this.bones[pa]!).add(b);
      this.bones.push(b);
    });
    if (hands)
      for (const d of DIGITS[hands]) {
        const b = new THREE.Bone();
        b.position.copy(d.at).sub(d.on < NB ? J[d.on]! : DIGITS[hands][d.on - NB]!.at).multiplyScalar(H);
        (d.on < NB ? this.bones[d.on]! : this.digits[d.on - NB]!).add(b);
        this.digits.push(b);
      }
    this.headAnchor.position.set(0, 0.848 - this.at[BI.head]!.y, -this.at[BI.head]!.z).multiplyScalar(H);
    this.headAnchor.scale.setScalar(HEAD_BIG);
    this.bones[BI.head]!.add(this.headAnchor);
  }

  /** The body itself, in the mesh's own pose. Bind before the first pose. */
  bind(mesh: THREE.SkinnedMesh) {
    this.root.add(mesh);
    this.root.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton([...this.bones, ...this.digits]));
  }

  /** The same for a mesh measured in heights (shared by everyone of that build). */
  bindHeights(mesh: THREE.SkinnedMesh) {
    this.root.add(mesh);
    const inverse = this.at.map((p) => new THREE.Matrix4().makeScale(this.H, this.H, this.H).setPosition(-p.x * this.H, -p.y * this.H, -p.z * this.H));
    for (const d of this.hands ? DIGITS[this.hands] : []) {
      const p = d.at.clone().sub(J[hostOf(d.on)]!).add(this.at[hostOf(d.on)]!);
      inverse.push(new THREE.Matrix4().makeScale(this.H, this.H, this.H).setPosition(-p.x * this.H, -p.y * this.H, -p.z * this.H));
    }
    mesh.bind(new THREE.Skeleton([...this.bones, ...this.digits], inverse), new THREE.Matrix4());
  }

  /** Plays one move over his running. `from`…`to` = which part of it, in `T` seconds; `hold` = stay at its end; `top` = only
   *  from the waist up while he is moving; `far` = stretches how far it carries him (two men of different heights on one ground). */
  /** Seconds left in which whatever he starts comes in slowly: he was on his way to the floor and the game took it back. */
  gentle = 0;
  /** Free football: see `over` in finish(). */
  seams = false;
  private over = 0;
  play(id: AnyMove, T = lengthOf(id, this.arc), o: { from?: number; to?: number; mirror?: boolean; in?: number; out?: number; hold?: boolean; top?: boolean; far?: number } = {}) {
    this.round = null;
    if (!this.one) this.below = this.going < 0.4 ? 1 : 0;
    if (this.seams) this.over = Math.max(this.over, this.one?.k ?? 0);
    // One move cut off by another goes on from the shape he is in.
    // (Arcade: even one that had only just begun. Two starting within a frame or two of each other would pop.)
    if (this.one && this.one.k > (this.solid ? 0.02 : 0.25)) {
      // (On ground of its own, a move stays where it was in the world, not where he is by now.)
      this.cut = { p: this.pose.slice(), t: 0, at: this.spot(), world: !!this.ground };
    }
    // (Arcade poses are further apart: a little longer from one into the next, or his hands snap across.)
    const slow = this.solid ? 1.6 : 1;
    this.one = { id, t: 0, T, from: o.from ?? 0, to: o.to ?? 1, mirror: o.mirror ?? false, k: 0, in: Math.max((o.in ?? 0.1) * slow, this.gentle > 0 ? 0.4 : 0), out: (o.out ?? 0.16) * slow, hold: o.hold ?? false, at: -1, top: o.top ?? false, far: o.far ?? 1 };
  }
  stop() {
    this.one = null;
    this.cut = null;
    this.square = this.grounded = false;
  }
  get playing(): Move | null {
    return (this.one?.id ?? null) as Move | null;
  }
  /** Ends a held move, easing back to running. */
  release(out = 0.18) {
    const o = this.one;
    if (!o || !o.hold) return;
    o.hold = false;
    o.from = o.to = o.at >= 0 ? o.at : mix(o.from, o.to, clamp(o.t / o.T, 0, 1));
    o.at = -1;
    // (Arcade. Called off before he was all the way into it: out from as far in as he had come, not all the way in first.)
    if (this.solid && o.k < 0.98) o.full = o.k;
    o.t = 1;
    o.in = 0.01;
    o.out = out;
    o.T = 1 + out;
  }
  /** What he is doing has him from the waist up only from here on: his legs are his own, over a few pictures, and his arms go on with it. */
  waist() {
    if (this.one) this.one.top = true;
  }
  /** Ends whatever he is doing, held or not, easing back to running. */
  quit(out = 0.2) {
    const o = this.one;
    if (!o || (!o.hold && o.T - o.t < out)) return;
    o.hold = true;
    this.release(out);
  }
  /** Lets a move the game was steering (`seek`) run on by itself from where it is. */
  runOut(out = 0.2, top = true) {
    const o = this.one;
    if (!o || !o.hold) return;
    if (o.at >= 0) o.from = o.at;
    o.to = 1;
    o.at = -1;
    o.hold = false;
    o.T = Math.max(out + 0.02, (1 - o.from) * lengthOf(o.id, this.arc));
    if (this.solid && o.k < 0.98) {
      // (Arcade. Asked for before he was all the way into it: he goes on coming in from where he is, while it runs on.)
      o.from -= ((1 - o.from) / o.T) * o.t;
      o.T += o.t;
    } else {
      o.t = 0;
      o.in = 1e-4;
    }
    o.out = out;
    o.top = top;
  }
  /** He is at the end of a move that is held there (or was told to stay). */
  get holdsOn() {
    const o = this.one;
    return !!o && o.hold && (o.at >= 0 || o.t >= o.T);
  }
  /** Stays just as he is in the move he is playing. */
  stay() {
    const o = this.one;
    if (!o) return;
    o.at = o.at >= 0 ? o.at : mix(o.from, o.to, clamp(o.t / o.T, 0, 1));
    o.hold = true;
  }
  /** The ball in the move he is playing: how much each hand has it, or null once it is gone. */
  holding(): [number, number] | null {
    const o = this.one;
    const c = o && clipOf(o.id, this.arc);
    const A = c?.A ?? (this.arc ? arcade : moves);
    if (!o || !c || c.b === undefined || !A) return null;
    const f = Math.round((o.at >= 0 ? o.at : mix(o.from, o.to, clamp(o.t / o.T, 0, 1))) * (c.n - 1));
    if (A[c.b + f * 5 + 1]! < 0) return null;
    const [p, n] = [A[c.b + f * 5 + 3]! / 1000, A[c.b + f * 5 + 4]! / 1000];
    return o.mirror ? [n, p] : [p, n];
  }
  /** Where the ball is in the move he is playing (his space, heights), whoever has it. False if that move has no ball. */
  ballIn(out: THREE.Vector3): boolean {
    const o = this.one;
    const c = o && clipOf(o.id, this.arc);
    const A = c?.A ?? (this.arc ? arcade : moves);
    if (!o || !c || c.b === undefined || !A) return false;
    const p = (o.at >= 0 ? o.at : mix(o.from, o.to, clamp(o.t / o.T, 0, 1))) * (c.n - 1);
    const i = Math.min(c.n - 2, Math.floor(p));
    const at = (k: number) => mix(A[c.b! + i * 5 + k]!, A[c.b! + (i + 1) * 5 + k]!, p - i) / 1e4;
    out.set(o.mirror ? -at(0) : at(0), at(1), at(2));
    return true;
  }
  /** The hand the ball comes to next in the move he is playing, how many of its frames from now (`within` at most), and where it is then
   *  (his space, heights, into `out`). Null while a hand has it, or if none gets it that soon. */
  nextHand(within: number, out: THREE.Vector3): { h: 0 | 1; left: number } | null {
    const o = this.one;
    const c = o && clipOf(o.id, this.arc);
    const A = c?.A ?? (this.arc ? arcade : moves);
    if (!o || !c || c.b === undefined || !A) return null;
    const p = (o.at >= 0 ? o.at : mix(o.from, o.to, clamp(o.t / o.T, 0, 1))) * (c.n - 1);
    for (let f = Math.ceil(p); f <= Math.min(c.n - 1, p + within); f++) {
      const b = c.b + f * 5;
      const h = A[b + 3]! > 500 ? 0 : A[b + 4]! > 500 ? 1 : -1;
      if (h < 0) continue;
      out.set((o.mirror ? -A[b]! : A[b]!) / 1e4, A[b + 1]! / 1e4, A[b + 2]! / 1e4);
      return { h: (o.mirror ? 1 - h : h) as 0 | 1, left: f - p };
    }
    return null;
  }
  /** Square his chest to the front while a move plays (a shooter faces the rim however the recorded one stood). */
  square = false;
  /** How high his hips are in the pose he is in (heights). */
  get hipsUp() {
    return this.pose[NB * 4 + 1]!;
  }
  /** The game lifts him off the floor itself: the recording's own jump is taken out. */
  grounded = false;
  /** How much of him the move he is playing has just now (0…1), and how far through it he is. */
  get inMove(): number {
    return this.one?.k ?? 0;
  }
  get through(): number {
    return this.one ? clamp(this.one.t / this.one.T, 0, 1) : 1;
  }
  /** Puts the running one-off move at a spot of its own (0…1) instead of letting it run. */
  seek(u: number) {
    if (this.one) this.one.at = u;
  }

  /** The way he holds himself when he isn't going anywhere, over the plain standing one: a stance, the pocket, locked up with a
   *  man. The last is the one he is easing into. */
  private bases: { id: AnyMove; mirror: boolean; u: number; k: number; rate: number; out: boolean }[] = [];
  base(id: AnyMove | null, mirror = false, phase = 0, rate = 1) {
    const now = this.bases[this.bases.length - 1];
    if (!id) for (const b of this.bases) b.out = true;
    else if (!now || now.out || now.id !== id || now.mirror !== mirror) {
      if (this.bases.length > 2) this.bases.shift();
      this.bases.push({ id, mirror, u: phase, k: 0, rate, out: false });
    }
  }
  /** Puts the pose he holds at a spot of its own (0…1): two men locked together keep the same time. */
  beat(u: number) {
    for (const b of this.bases) b.u = u;
  }
  /** How much his legs are walking and not standing in that pose. */
  private afoot = 0;
  /** Bows him further forward when he runs (radians): a back runs lower than a lineman. */
  bow = 0;

  private walk: Matcher | null = null;
  private strides: ArcadeWalk | null = null;
  /** How far round his stride he is (arcade), and the shape he was in as he set off. */
  private stride = 0;
  /** Where he is in his round of two steps (arcade football), 0 to 1: both ways of running put the left foot down at 0. Set it as a move begins or ends, so that
   *  the drawing and his legs are at the same step and no foot slips. */
  get step() {
    return this.stride;
  }
  set step(u: number) {
    if (Number.isFinite(u)) this.stride = ((u % 1) + 1) % 1;
  }
  private ways: { id: AnyMove; mirror: boolean; k: number }[] = [];
  private gallop(P: Float32Array, g: Going, vf: number, vl: number, w: number) {
    const { of, v } = gaits(vf, vl, g.arcade === "heavy", g.low);
    // (From one way of going into another over a few frames: a man being pushed about changes his mind all the time.)
    const e = g.snap || this.calm >= 1 ? 1 : 1 - Math.exp(-9 * g.dt);
    for (const m of this.ways) m.k *= 1 - e;
    for (const [gait, k, mirror] of of) {
      const id = g.run?.[gait] ?? gait;
      let m = this.ways.find((x) => x.id === id && x.mirror === mirror);
      if (!m) this.ways.push((m = { id: id as (typeof this.ways)[number]["id"], mirror, k: 0 }));
      m.k += k * e;
    }
    this.ways = this.ways.filter((m) => m.k > 0.004);
    const sum = this.ways.reduce((s, m) => s + m.k, 0);
    this.stride = (this.stride + strideRate(v, this.ways.reduce((s, m) => s + strideOf(m.id) * m.k, 0) / sum) * g.dt) % 1;
    for (const m of this.ways) add(P, m.id, this.stride, (w * m.k) / sum, m.mirror);
  }
  /** 0 = moving, 1 = standing where he is. */
  private calm = 1;
  private handsUp = 0;
  private stood: Move | null = null;
  private stoodWas: Move | null = null;
  private stoodK = 1;
  private rest = 9;

  /** Work out his pose for how he is going. */
  move(g: Going) {
    const v = Math.hypot(g.vf, g.vl);
    const ease = (r: number) => (g.snap ? 1 : 1 - Math.exp(-r * g.dt));
    this.going = v;
    this.steps = !!g.arcade;
    if (this.gentle > 0) this.gentle -= g.dt;
    const walk = this.arc ? null : (this.walk ??= new Matcher(g.seed));
    const P = this.pose;
    const push = Math.hypot(g.af, g.al);
    const turn = g.turn ?? 0;

    // Running at an angle to where he looks: his hips and legs go the way he's running, his chest stays on what he's
    // watching. (Low, on defense, he slides instead until it's a real run.)
    let ang = v > 0.05 ? Math.atan2(g.vl, g.vf) : 0;
    if (Math.abs(ang) > 1.95) ang = ang > 0 ? ang - Math.PI : ang + Math.PI;
    // (Arcade: a low one opens up as soon as side steps can no longer keep up, and the further round the faster he goes.)
    const open = g.arcade ? smooth((v - (g.low ? 0.5 : 0.55)) / (g.low ? 0.4 : 0.5)) : g.low ? smooth((v - 1.7) / 0.5) : smooth((v - 0.55) / 0.5);
    const most = g.arcade ? 1.15 + 0.2 * smooth((v - 1) / 0.8) : 1.15;
    const want = clamp(ang, -most, most) * (g.arcade ? 1 : 0.88) * open;
    // (Arcade: never faster than hips turn: from a backpedal into a run they come all the way round, over a step or two.)
    const round = (want - this.twist) * ease(g.arcade ? 15 : 10);
    this.twist += g.arcade && !g.snap ? clamp(round, -HIPS * g.dt, HIPS * g.dt) : round;
    const [c, s] = [Math.cos(this.twist), Math.sin(this.twist)];

    // Standing still for a moment: he settles. Anything else and he goes, from exactly the pose he is in.
    this.rest = !(g.ball && g.safe) && v < 0.13 && push < 1.6 && Math.abs(turn) < 0.6 ? this.rest + g.dt : 0;
    if (g.snap) this.rest = v < 0.13 && !(g.ball && g.safe) ? 9 : 0;
    const still = !!walk && this.rest > 0.16;
    if (!still && this.calm > 0) {
      if (!g.snap && !g.arcade) walk?.leave(P);
      if (g.arcade && this.calm >= 1) this.stride = g.seed < 0.5 ? 0.86 : 0.36;
      if (!g.arcade || g.snap) this.calm = 0;
    }
    // (Arcade: he bursts out of his stance over a tenth of a second or so, and pulls up quicker.)
    this.calm = g.snap ? (still ? 1 : 0) : still ? Math.min(1, this.calm + g.dt * (g.arcade ? 4.5 : 2.6)) : Math.max(0, this.calm - g.dt * 7);
    const k = smooth(this.calm);
    P.fill(0);
    if (!walk) {
      // (The arcade way he stands, goes and stops all in one: arcade-walk.ts.)
      this.strides ??= new ArcadeWalk(g.seed, (o, id, u, w, flip) => add(o, id as AnyMove, u, w, flip, true));
      P.set(this.strides.step({ dt: g.dt, vl: g.vl * c - g.vf * s, vf: g.vl * s + g.vf * c, al: g.al * c - g.af * s, af: g.al * s + g.af * c, low: g.low, ball: g.ball, snap: g.snap, hand: this.hand, safe: g.safe ?? this.hand, stand: g.stand ?? "idle", handle: g.handle ?? "hset", ...(g.guard ? { guard: g.guard } : {}), ...(g.slide ? { slide: g.slide } : {}), clock: g.clock, seed: g.seed, turn, ...(g.gait ? { gait: g.gait } : {}) }));
    } else if (k < 1 && g.arcade) this.gallop(P, g, g.vl * s + g.vf * c, g.vl * c - g.vf * s, 1 - k);
    else if (k < 1) {
      const m = walk.step({ dt: g.dt, vl: g.vl * c - g.vf * s, vf: g.vl * s + g.vf * c, al: g.al * c - g.af * s, af: g.al * s + g.af * c, turn, rate: g.rate ?? 10, hip: g.low ? 0.435 + 0.09 * smooth((-g.vf / Math.max(v, 0.2) - 0.35) / 0.4) : g.ball ? (v < 0.2 ? 0.485 : 0.505) : v > 1.8 ? 0.53 : 0.547, ball: g.ball, snap: g.snap, ...(g.ball && g.safe ? { hand: this.hand, loose: this.flight, safe: g.safe } : {}) });
      for (let i = 0; i < POSE; i++) P[i] = m[i]! * (1 - k);
      // Fingers: loose when he strolls, closed when he runs.
      const f = fists();
      const q = smooth((v - 0.8) / 1.2);
      for (const b of [BI.fingp, BI.fingn]) for (let n = 0; n < 4; n++) P[b * 4 + n] = mix(f[0]![b * 4 + n]!, f[1]![b * 4 + n]!, q) * (1 - k);
    }
    // On defense his hands stay up and busy whatever his feet do, until it is a run.
    const busy = g.low && g.hoops && !g.ball ? 0.85 * (1 - smooth((v - 1.3) / 0.7)) : 0;
    this.handsUp += (busy - this.handsUp) * ease(7);
    // (The arcade ones have arms of their own while he stands: only his feet going need them kept up.)
    const up = this.handsUp * (this.arc && g.slide ? smooth(v / 0.35) : 1);
    if (up * (1 - k) > 0.01) {
      const arms = ((this.arc && g.slide) || "guard") as AnyMove;
      _one.fill(0);
      add(_one, arms, g.clock / lengthOf(arms, this.arc) + g.seed, 1, !this.arc && g.seed > 0.5, this.arc);
      for (let i = BI.clavp * 4; i < BI.thighp * 4; i += 4) {
        let dot = 0;
        for (let q = 0; q < 4; q++) dot += P[i + q]! * _one[i + q]!;
        const w = up;
        for (let q = 0; q < 4; q++) P[i + q] = P[i + q]! * (1 - w) + _one[i + q]! * (dot < 0 ? -w : w) * (1 - k);
      }
    }
    if (k > 0 && g.arcade) {
      const id = g.low ? "stDb1" : "idStand";
      add(P, id, g.clock / lengthOf(id) + g.seed, k, false);
    } else if (k > 0) {
      const id = g.ball ? "hset" : g.hoops ? (g.low ? "guard" : (g.stand ?? "idle")) : g.low ? "dset" : "stand";
      // From one way of standing into another over half a second, not all at once.
      if (id !== this.stood) {
        this.stoodWas = this.stood && this.calm > 0.5 && !g.snap ? this.stood : null;
        this.stood = id;
        this.stoodK = this.stoodWas ? 0 : 1;
      }
      this.stoodK = Math.min(1, this.stoodK + g.dt * 2.2);
      const m = smooth(this.stoodK);
      const at = (x: Move) => (x === "hset" ? this.ballBeat : (g.hoops ? g.clock / lengthOf(x) : g.clock * 0.5) + g.seed);
      add(P, id, at(id), k * m, false);
      if (m < 1 && this.stoodWas) add(P, this.stoodWas, at(this.stoodWas), k * (1 - m), false);
    }
    const big = this.arc ? 1.7 : 1;
    this.lean[0] = this.lean[0]! + (clamp(g.al * 0.013, -0.15, 0.15) * big - this.lean[0]!) * ease(9);
    this.lean[1] = this.lean[1]! + (clamp(g.af * 0.008, -0.08, 0.1) * big - this.lean[1]!) * ease(9);

    if (this.bases.length) {
      // Legs only while he is on the spot: moving, his feet are the recording's.
      // (Eased, or a man being pushed about would have two pairs of feet.)
      this.afoot += (smooth(g.arcade ? (v - 0.06) / 0.16 : (v - 0.14) / 0.34) - this.afoot) * ease(g.arcade ? 9 : 5);
      const feet = 1 - this.afoot;
      for (const b of this.bases) {
        b.u += (g.dt * b.rate) / lengthOf(b.id, this.arc);
        b.k = g.snap && !b.out ? 1 : clamp(b.k + (b.out ? -g.dt / 0.22 : g.dt / (g.arcade ? 0.4 : 0.26)), 0, 1);
        _one.fill(0);
        add(_one, b.id, b.u, 1, b.mirror, this.arc);
        blendPose(P, _one, smooth(b.k), smooth(b.k) * feet);
      }
      const last = this.bases[this.bases.length - 1]!;
      this.bases = !last.out && last.k >= 1 ? [last] : this.bases.filter((b) => !b.out || b.k > 0);
    }
    // What he was doing, seen from the ground his move is drawn on.
    this.ground = g.from ?? null;
    if (g.from) shift(P, g.from, false);
    if (this.cut) {
      const c = this.cut;
      c.t += g.dt;
      const w = 1 - smooth(c.t / 0.22);
      if (w <= 0 || g.snap || !this.one) this.cut = null;
      else {
        const p = _cut;
        p.set(c.p);
        if (c.world || g.from) {
          const [x, z, yaw] = this.spot();
          const [dx, dz] = [(c.at[0] - x) / this.H, (c.at[1] - z) / this.H];
          const [cs, sn] = [Math.cos(yaw), Math.sin(yaw)];
          shift(p, [dx * cs - dz * sn, dx * sn + dz * cs, c.at[2] - yaw], false);
        }
        blendPose(P, p, w);
      }
    }
    const o = this.one;
    if (o) {
      o.t += g.dt;
      const u = o.t / o.T;
      const kIn = smooth(o.t / o.in);
      const kOut = o.hold ? 1 : 1 - smooth((o.t - (o.T - o.out)) / o.out);
      o.k = Math.min(kIn, kOut) * (o.full ?? 1);
      if (u >= 1 && !o.hold) this.stop();
      else {
        this.below += ((o.top && v > 0.4 ? 0 : 1) - this.below) * ease(9);
        const kb = o.top ? o.k * this.below : o.k;
        _one.fill(0);
        const at = o.at >= 0 ? o.at : mix(o.from, o.to, clamp(u, 0, 1));
        if (this.arc ? clipOf(o.id, true).marks : o.id in CLIPS && "marks" in CLIPS[o.id as Move]) addSmooth(_one, o.id, at, o.mirror, this.arc);
        else add(_one, o.id, at, 1, o.mirror, this.arc);
        // (The recorded spin travels; here the game moves him.)
        if (o.id === "spin") _one[NB * 4] = _one[NB * 4 + 2] = 0;
        if (o.far !== 1) [_one[NB * 4], _one[NB * 4 + 2]] = [_one[NB * 4]! * o.far, _one[NB * 4 + 2]! * o.far];
        for (let i = 0; i < NB; i++) {
          const w = i === 0 || i >= BI.thighp ? kb : o.k;
          const n = i * 4;
          let dot = 0;
          for (let q = 0; q < 4; q++) dot += P[n + q]! * _one[n + q]!;
          // (Turned about half-way round from it, the short way changes sides while he comes in, and he would whip round in one picture: which way he goes is settled as it begins.)
          if (i === 0 && this.keeps) dot = this.goesRound(P, _one, dot);
          for (let q = 0; q < 4; q++) P[n + q] = P[n + q]! * (1 - w) + _one[n + q]! * (dot < 0 ? -w : w);
        }
        for (let i = NB * 4; i < POSE; i++) P[i] = mix(P[i]!, _one[i]!, kb);
      }
    }
    for (let i = 0; i < NB; i++) {
      const n = i * 4;
      const l = Math.hypot(P[n]!, P[n + 1]!, P[n + 2]!, P[n + 3]!) || 1;
      for (let q = 0; q < 4; q++) P[n + q] = P[n + q]! / l;
    }
  }
  /** Where the ball is in its bounce (0…1), so his arm and it agree. */
  ballBeat = 0;

  /** Set his bones: the recording, with as much of the wanted pose over it as asked, hands and feet where they belong. */
  finish(d: Drive, dt: number, snap: boolean, floorY = 0) {
    const { bones, pose: P, H } = this;
    const q = (i: number) => bones[i]!.quaternion;
    const h = NB * 4;
    for (let i = 0; i < NB; i++) q(i).fromArray(P, i * 4);
    for (const s of [0, 1] as const) if (this.grip[s]! > 0.01) q(s ? BI.fingn : BI.fingp).slerp(_q.setFromAxisAngle(CURL[s], 0.85), this.grip[s]!);
    if (this.digits.length) this.fingers(snap ? 1 : 1 - Math.exp(-16 * dt));
    const hip = bones[0]!.position.set(P[h]!, (this.grounded ? Math.min(P[h + 1]!, 0.562) : P[h + 1]!) + this.lift, P[h + 2]!);
    // (Falls are worked out on bare bones: the arcade man is thicker, and lying down he would be a hand deep in the grass.)
    if (this.solid && this.ground) hip.y = Math.max(hip.y, LYING);
    // (From one move straight into the next his hips stay the move's: they don't turn the way he runs for the moment between.)
    if (this.over > 0) this.over = Math.max(0, this.over - dt * 1.5);
    const free = 1 - Math.max(this.over, this.one?.k ?? 0) * (this.one?.top ? this.below : 1);
    // Hips turn the way he runs; the trunk turns back.
    if (Math.abs(this.twist) > 0.01) {
      const t = this.twist * free;
      q(0).premultiply(_q.setFromAxisAngle(UP, t));
      q(BI.spine).premultiply(_q.setFromAxisAngle(UP, -t * 0.42));
      q(BI.chest).premultiply(_q.setFromAxisAngle(UP, -t * 0.42));
      _q.setFromAxisAngle(UP, t);
      // (On ground that isn't under him yet they turn where HE is, not about where the move is drawn: he would jump a yard and more.)
      const off = this.keeps && this.ground ? 1 - (this.one?.k ?? 0) : 0, ox = off * (this.ground?.[0] ?? 0), oz = off * (this.ground?.[1] ?? 0);
      hip.x -= ox;
      hip.z -= oz;
      hip.applyQuaternion(_q);
      hip.x += ox;
      hip.z += oz;
    }
    if (this.square && this.one) {
      _a.set(0, 0, 1).applyQuaternion(q(BI.chest)).applyQuaternion(q(BI.spine)).applyQuaternion(q(0));
      _q.setFromAxisAngle(UP, -Math.atan2(_a.x, _a.z) * this.one.k);
      q(0).premultiply(_q);
      hip.applyQuaternion(_q);
    }
    // He leans the way he is cutting, from the ground up.
    if (d.body < 1) {
      const k = (1 - d.body) * free;
      _q.setFromAxisAngle(_x.set(0, 0, 1), -this.lean[0]! * k).multiply(_q2.setFromAxisAngle(_x.set(1, 0, 0), this.lean[1]! * k + this.bow * k * smooth((this.going - 1.2) / 1)));
      q(0).premultiply(_q);
      hip.applyQuaternion(_q);
    }

    // The wanted pose, as this skeleton would hold it.
    const go = (i: number, world: THREE.Quaternion, parent: THREE.Quaternion, w: number) => {
      if (w > 0.001) q(i).slerp(_qb.copy(parent).invert().multiply(world), w);
    };
    if (d.body > 0.001) {
      const w = d.body;
      hip.lerp(d.at, w);
      _qa.copy(d.hips).slerp(d.chest, 0.45);
      go(BI.hips, d.hips, ONE, w);
      go(BI.spine, _qa, d.hips, w);
      go(BI.chest, d.chest, _qa, w);
    }
    hip.multiplyScalar(H);
    // Who is where so far (his space).
    const G = _G;
    for (let i = 0; i < 5; i++) G[i]!.copy(PARENT[i]! < 0 ? ONE : G[PARENT[i]!]!).multiply(q(i));
    if (d.look > 0.001) {
      _qa.copy(G[BI.chest]!).slerp(d.head, 0.45);
      go(BI.neck, _qa, G[BI.chest]!, d.look);
      G[BI.neck]!.copy(G[BI.chest]!).multiply(q(BI.neck));
      go(BI.head, d.head, G[BI.neck]!, d.look);
    }
    for (const s of [0, 1] as const) {
      const a = s ? BI.clavn : BI.clavp;
      const aw = d.arms[s]!;
      if (aw > 0.001) {
        // The whole shoulder comes up with a raised arm.
        _a.set(0, -1, 0).applyQuaternion(d.arm[s]!).applyQuaternion(_qa.copy(d.chest).invert());
        const up = clamp((_a.y + 0.25) * 0.42, 0, 0.45);
        _q2.setFromAxisAngle(_x.set(0, 0, 1), s ? -up : up).multiply(_q.setFromAxisAngle(UP, (s ? 1 : -1) * clamp(_a.z, -0.4, 0.8) * 0.22));
        q(a).slerp(_q2, aw);
        G[a]!.copy(G[BI.chest]!).multiply(q(a));
        // (Measured from his chest as it really is, so an arm the game moves still belongs to a body the recording moves.)
        _q2.copy(G[BI.chest]!).multiply(_qa.copy(d.chest).invert());
        const put = (i: number, w: THREE.Quaternion, pa: number) => {
          _qa.copy(_q2).multiply(w).multiply(STRAIGHT[i]!);
          q(i).slerp(_qb.copy(G[pa]!).invert().multiply(_qa), aw);
          G[i]!.copy(G[pa]!).multiply(q(i));
        };
        put(a + 1, d.arm[s]!, a);
        put(a + 2, d.fore[s]!, a + 1);
        q(a + 3).slerp(ONE, aw);
        put(a + 4, d.hand[s]!, a + 2);
      }
      const l = s ? BI.thighn : BI.thighp;
      const lw = d.legs;
      if (lw > 0.001) {
        const put = (i: number, w: THREE.Quaternion, pa: number) => {
          _qa.copy(w).multiply(STRAIGHT[i]!);
          q(i).slerp(_qb.copy(G[pa]!).invert().multiply(_qa), lw);
          G[i]!.copy(G[pa]!).multiply(q(i));
        };
        put(l, d.thigh[s]!, 0);
        put(l + 1, d.shin[s]!, l);
        put(l + 2, d.foot[s]!, l + 1);
        q(l + 3).slerp(ONE, lw);
      }
    }
    this.cushion(dt, snap, 0, BI.clavp);
    this.root.updateMatrixWorld(true);
    // (A recording that is already low goes no lower.)
    const room = this.sink > 0 ? clamp((P[h + 1]! - 0.455) / 0.06, 0, 1) : 1;
    this.sunk += (this.sink * room * (planted0(d) ? free : 0) - this.sunk) * (snap ? 1 : 1 - Math.exp(-14 * dt));
    if (Math.abs(this.sunk) > 0.001) {
      // Down (or up) from the hips with his feet left where they are, chest over his knees.
      for (const s of [0, 1] as const) {
        const l = s ? BI.thighn : BI.thighp;
        bones[l + 3]!.getWorldPosition(_toe[s]);
        bones[l + 2]!.getWorldPosition(_ank[s]);
      }
      hip.y -= this.sunk * H;
      hip.z -= Math.max(0, this.sunk) * 0.35 * H;
      const lean = this.sunk * 3.4;
      q(BI.spine).multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), lean * 0.6));
      q(BI.chest).multiply(_q.setFromAxisAngle(_x, lean * 0.4));
      q(BI.neck).multiply(_q.setFromAxisAngle(_x, -lean * 0.8));
      this.root.updateMatrixWorld(true);
    }
    if (this.tip[0] || this.tip[1]) {
      for (const [b, w] of [[BI.spine, 0.55], [BI.chest, 0.45]] as const) q(b).multiply(_q.setFromAxisAngle(_x.set(0, 0, 1), this.tip[0]! * w)).multiply(_q.setFromAxisAngle(_x.set(0, 1, 0), this.tip[1]! * w));
      this.root.updateMatrixWorld(true);
    }
    const sank = Math.abs(this.sunk) > 0.001;

    // Feet: where one lands it stays until it leaves the ground.
    const keep = Math.exp(-15 * dt);
    const planted = d.legs < 0.5;
    // (Only on his feet: going down, on the grass or in a tackle they are the move's.)
    const steps = this.steps && !this.ground && !this.grounded && P[h + 1]! > 0.34;
    for (const s of [0, 1] as const) {
      const l = s ? BI.thighn : BI.thighp;
      const toe = sank ? _a.copy(_toe[s]) : bones[l + 3]!.getWorldPosition(_a);
      const off = this.off[s]!;
      // (Between two ways of going neither may say so: on the grass is on the grass, unless he stands on the other one.)
      const down = planted && (P[h + 3 + s]! > 0.5 || (steps && toe.y - floorY < 0.022 * H && !(P[h + 4 - s]! > 0.5)));
      let rise = 0;
      if (snap) off.set(0, (this.hop[s] = 0), 0);
      if (this.hop[s]! > 0 && planted) {
        // Catching up: the foot comes off the floor and lands a little past where it belongs.
        const u = Math.min(1, this.hop[s]! + dt / (steps ? mix(0.2, 0.11, smooth((this.going - 0.6) / 1.4)) : this.arc ? 0.2 : 0.25));
        off.copy(this.hopOff[s]!).multiplyScalar(1 - 1.4 * smooth(u));
        rise = (steps ? Math.sin(Math.PI * u) ** 0.5 : Math.sin(Math.PI * u)) * (this.arc || steps ? 0.055 : 0.03) * H;
        this.hop[s] = u >= 1 ? 0 : u;
        this.plant[s]!.set(toe.x + off.x, 0, toe.z + off.z);
      } else if (down && !snap) {
        if (!this.held[s]) this.plant[s]!.set(toe.x + off.x, 0, toe.z + off.z);
        off.set(this.plant[s]!.x - toe.x, 0, this.plant[s]!.z - toe.z);
        // Too far to hold: he steps.
        const m = off.length();
        // (With the other one in the air this one waits, further out.)
        const near = 0.11 * H;
        const most = steps ? (this.hop[1 - s] ? 0.24 : 0.15) * H : near;
        if (m > (this.going < 0.1 ? 0.022 : 0.055) * H && (this.going < 1.1 || ((this.arc || steps) && m > near * 0.8)) && !this.hop[1 - s]) {
          this.hop[s] = 0.001;
          this.hopOff[s]!.copy(off);
        }
        if (m > most) {
          off.multiplyScalar(most / m);
          this.plant[s]!.set(toe.x + off.x, 0, toe.z + off.z);
        }
      } else off.multiplyScalar(keep);
      this.held[s] = down && !snap;
      const an = sank ? _t.copy(_ank[s]) : bones[l + 2]!.getWorldPosition(_t);
      // Nothing goes through the floor either.
      const low = Math.min(an.y - 0.036 * H, toe.y - 0.012 * H) - floorY;
      // (Arcade shoes are big: a foot on its way somewhere is picked up, not scuffed along.)
      // (Also when he only shuffles or turns on the spot: what counts is that the foot is going somewhere.)
      const trod = this.trod[s]!;
      const moves = !snap && dt > 0 && Math.hypot(toe.x - trod.x, toe.z - trod.z) > 0.3 * H * dt;
      trod.copy(toe);
      const swing = (this.arc || steps) && !down && planted && (this.going > 0.12 || moves) && !this.grounded ? 1 : 0;
      this.clear[s] = snap ? 0 : this.clear[s]! + (swing - this.clear[s]!) * (1 - Math.exp(-(swing ? 34 : 26) * dt));
      // (Football: a step is that high above the grass, also for a foot that was drawn in it.)
      const up = Math.max(rise + (steps && low < 0 ? -low : 0), low < 0 ? -low : 0, this.clear[s]! * 0.034 * H - (toe.y - floorY));
      if (sank || off.lengthSq() > 1e-6 || up > 0) this.bend(l, _t.copy(an).add(off).setY(an.y + up), true);
    }
    this.regrounded();
    // (Feet have weight too, and stay above the floor.)
    if (this.solid && dt > 0) for (const s of [0, 1] as const) this.carryOn(2 + s, s ? BI.footn : BI.footp, s ? BI.thighn : BI.thighp, dt, snap, 28, 0.04);
    // Hands: on what they hold.
    for (const s of [0, 1] as const) {
      const k = d.reachK[s]!;
      if (k < 0.002) continue;
      const a = s ? BI.armn : BI.armp;
      const at = bones[a + 3]!.getWorldPosition(_c);
      this.bend(a, _t.copy(d.reach[s]!).multiplyScalar(H).applyMatrix4(this.root.matrixWorld).lerp(at, 1 - k), false);
    }
    // (Arms last: once they have been put where the game wants them.)
    this.cushion(dt, snap, BI.clavp, BI.thighp);
    this.newborn = false;
    this.bones[BI.chest]!.updateWorldMatrix(false, true);
  }

  /** Arcade: no arm goes round faster than this (radians a second), whoever asked for it. Last thing in a
   *  frame. `free` = his left, his right arm is left alone (it has the ball). */
  private armWas: THREE.Quaternion[] = [];
  steady(dt: number, most: number, free: readonly [boolean, boolean]) {
    for (let i = BI.clavp as number; i < BI.thighp; i++) {
      const q = this.bones[i]!.quaternion;
      const was = (this.armWas[i] ??= q.clone());
      if (!free[i < BI.clavn ? 0 : 1]) q.copy(was.rotateTowards(q, dt > 0 ? most * Math.max(dt, 1 / 120) : 0));
      was.copy(q);
    }
    this.root.updateMatrixWorld(true);
    // (A hand that has hold of something is only watched, so that it lets go from where it is and not from where it was before.)
    if (this.solid) for (const s of [0, 1] as const) if (free[s]) this.watch(s, s ? BI.handn : BI.handp, dt); else this.carryOn(s, s ? BI.handn : BI.handp, s ? BI.armn : BI.armp, dt, false, 20);
    this.keepOut(free, dt, false);
    if (this.solid) this.wrists(free);
  }
  /** No wrist bends or twists further than a person's (arcade). A hand that takes hold of a ball after this is turned to it. */
  private wrists(free: readonly [boolean, boolean]) {
    for (const s of [0, 1] as const) {
      if (free[s]) continue;
      const W = WRIST[s]!;
      const q = this.bones[s ? BI.handn : BI.handp]!.quaternion;
      if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      wristOf(s, q, _wr);
      const [tw, bend, side] = [ease2(_wr[0]!, 80, 80), ease2(_wr[1]!, 55, 65), ease2(_wr[2]!, 24, 24)];
      if (tw === _wr[0] && bend === _wr[1] && side === _wr[2]) continue;
      _k0.copy(W.wide).multiplyScalar(bend * W.sign).addScaledVector(W.palm, side);
      const a = _k0.length();
      q.setFromAxisAngle(W.fore, tw);
      if (a > 1e-6) q.multiply(_q.setFromAxisAngle(_k0.divideScalar(a), a));
    }
  }
  private outBy = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** Moves are drawn on bare bones; the arcade man is thick. A hand that would be in his thigh, trunk or head is put on it.
   *  The very last thing done to his arms: whatever eases them afterwards would only take them back in. */
  private keepOut(free: readonly [boolean, boolean], dt: number, snap: boolean) {
    const S = this.solid;
    if (!S) return;
    const H = this.H;
    for (const s of [0, 1] as const) {
      const a = s ? BI.armn : BI.armp;
      const hand = this.bones[a + 3]!;
      const was = hand.getWorldPosition(_k5);
      const by = this.outBy[s]!;
      if (free[s]) {
        by.set(0, 0, 0);
        continue;
      }
      for (let go = 0; go < 3; go++) {
        // His wrist, the middle of his hand and the middle of his forearm, whichever is deepest in.
        hand.getWorldPosition(_k0);
        this.bones[a + 4]!.getWorldPosition(_k1).lerp(_k0, 0.2);
        this.bones[a + 1]!.getWorldPosition(_k4).lerp(_k0, 0.55);
        let most = 0;
        for (const p of [_k0, _k1, _k4]) {
          for (const b of S) {
            const at = this.bones[b.on]!;
            _k2.copy(p).applyMatrix4(_km.copy(at.matrixWorld).invert()).divideScalar(H).sub(b.at);
            const up = _k2.dot(b.up);
            // Across it, in shares of how thick it is there.
            const u = clamp(up / b.long, 0, 1);
            const off = up - u * b.long;
            _k2.addScaledVector(b.up, off - up);
            const [wx, wz] = [mix(b.x[0], b.x[1], u) + HAND_IN, mix(b.z[0], b.z[1], u) + HAND_IN];
            const r = Math.sqrt((_k2.x / wx) ** 2 + (_k2.y / Math.min(wx, wz)) ** 2 + (_k2.z / wz) ** 2);
            if (r >= 1) continue;
            const l = _k2.length();
            if (l < 1e-5) _k2.set(0, 0, 1);
            else _k2.divideScalar(l);
            // (His hand has further to go to get his forearm out.)
            const d = (r < 1e-4 ? wz : l / r - l) * (p === _k4 ? 1.6 : 1);
            if (d > most) {
              most = d;
              _k3.copy(_k2).transformDirection(at.matrixWorld);
            }
          }
        }
        if (most < 0.0005) break;
        this.bend(a, _k0.addScaledVector(_k3, Math.min(most, 0.1) * H), true, 3);
      }
      // (Over a few frames, there and back, or a hand passing his hip would be flicked aside.)
      const want = hand.getWorldPosition(_k0).sub(was);
      if (want.lengthSq() < 1e-8 && by.lengthSq() < 1e-8) continue;
      if (snap) by.copy(want);
      else by.lerp(want, 1 - Math.exp(-(want.lengthSq() > by.lengthSq() ? OUT_FAST : 12) * dt));
      this.bend(a, _k0.copy(was).add(by), true, 3);
    }
  }

  /** Every joint as it was asked for last frame, as it was shown, and what is still left of a jump between the two. */
  private asked: Float32Array | null = null;
  private shown = new Float32Array(NB * 4);
  private left = new Float32Array(NB * 4);
  private leftK = new Float32Array(NB);
  private newborn = true;
  /** Off for a move that really does whip an arm round (behind the back). */
  soft = true;
  /** How fast an arm may turn (radians a second) before it is eased. */
  quick = 24;
  /** He really is turning fast (a spin, a tackle), or his ground has changed under him: the hips and trunk are left as asked. */
  turning = false;
  /** Nobody's joint turns a quarter of the way round in a sixtieth of a second. When two poses that don't meet follow each
   *  other, he starts from the one he was in and the difference dies away. */
  private cushion(dt: number, snap: boolean, from: number, to: number) {
    const fresh = !this.asked || snap || this.newborn;
    // (A whip starts nothing new, but what is left of the way in still dies away.)
    const whip = from > 0 ? !this.soft : this.turning;
    const A = (this.asked ??= new Float32Array(NB * 4));
    // (How far a joint may honestly turn in this frame: a shooter's wrist and a sprinter's shin are the quickest.)
    const most = (from > 0 ? this.quick : 24) * Math.max(dt, 1 / 120);
    // (Not his legs: his feet have their own way of staying where they are.)
    for (let i = from; i < to; i++) {
      const q = this.bones[i]!.quaternion;
      const o = i * 4;
      if (fresh) this.leftK[i] = 0;
      else if (!whip) {
        _q.fromArray(A, o);
        if (q.angleTo(_q) > most * (i < 5 ? 0.45 : 1)) {
          _q2.copy(q).invert().premultiply(_qa.fromArray(this.shown, o));
          if (_q2.w < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w);
          _q2.toArray(this.left, o);
          this.leftK[i] = 1;
        }
      }
      q.toArray(A, o);
      if (this.leftK[i]! > 0) {
        const u = 1 - (this.leftK[i] = Math.max(0, this.leftK[i]! - dt / 0.2));
        _q2.identity().slerp(_q.fromArray(this.left, o), (1 - u) ** 3 * (1 + 3 * u + 6 * u * u));
        q.premultiply(_q2);
      }
      q.toArray(this.shown, o);
    }
  }
  /** Each hand on its way to the shape asked of it. */
  private fingers(k: number) {
    for (const s of [0, 1] as const) {
      const c = this.curl[s];
      const to = SHAPES[this.shape[s]];
      // (The fingers do the closing now, not the whole paddle.)
      this.bones[HANDS[s]!.fing]!.quaternion.slerp(ONE, 0.85);
      for (let i = 0; i < c.length; i++) c[i] = c[i]! + (to[i]! - c[i]!) * k;
      for (let i = 0; i < 10; i++) {
        const d = DIGITS[this.hands!][s * 10 + i]!;
        const q = this.digits[s * 10 + i]!.quaternion.setFromAxisAngle(d.bend, c[i]! - (d.bent - DIGITS.flat[s * 10 + i]!.bent));
        if (!d.joint) q.premultiply(_q.setFromAxisAngle(d.wide, SPREAD[d.finger]! * c[10]!));
      }
    }
  }

  // ── the ball he is dribbling ──────────────────────────────────────────────
  /** The hand it is in, or on its way up to (1 right, −1 left), and how far through the bounce (−1 = in his hand). */
  hand = 1;
  flight = -1;
  private flightT = 0.45;
  private from = new THREE.Vector3();
  /** Where the bounce lands if it isn't straight between his hands (his space, heights): behind his back. */
  private via: THREE.Vector3 | null = null;
  private wait = 0;
  /** He has just got it: it is in this hand. */
  takeBall(hand: number) {
    this.hand = hand;
    this.flight = -1;
    this.via = null;
  }
  /** A recorded dribble move ("cross", "between") that starts in the hand he has it in. */
  dribbleMove(kind: string, T: number) {
    return !!this.walk?.force(kind, this.hand, T);
  }
  /** Sends the ball to his other hand by way of a spot on the floor (his space, heights). */
  sendBall(via: THREE.Vector3, T: number, r: number, at: THREE.Vector3) {
    this.from.copy(this.root.worldToLocal(_bp.copy(at)));
    this.via = via;
    this.flight = 0;
    this.flightT = T;
    this.hand = -this.hand;
    void r;
  }
  /**
   * The ball, after `finish`: on his palm while the recorded dribbler has it, down to the floor and up to whichever hand
   * takes it when he doesn't. `r` = its size. Returns true as it hits the floor.
   */
  dribble(dt: number, r: number, out: THREE.Vector3, keep = false): boolean {
    const code = keep ? 2000 * this.hand : ((this.walk ?? this.strides)?.ballCode ?? 0);
    const h = code < 0 ? -1 : 1;
    const inHand = Math.abs(code) >= 2000 || code === 0;
    const palmAt = (k: number, o: THREE.Vector3) => {
      this.palm(k > 0 ? 1 : 0, o, _bn);
      // (Always on top of it or beside it, never holding it up from below.)
      if (_bn.y > -0.25) _bn.setY(-0.25).normalize();
      return o.addScaledVector(_bn, r);
    };
    this.wait += dt;
    let hit = false;
    if (this.flight < 0) {
      if (this.via) this.via = null;
      if (!keep && code !== 0 && (!inHand || h !== this.hand) && this.wait > 0.1) {
        palmAt(this.hand, out);
        this.from.copy(this.root.worldToLocal(_bp.copy(out)));
        this.flight = 0;
        this.flightT = 0.42;
        this.hand = h;
      }
    }
    if (this.flight >= 0) {
      const was = this.flight;
      const lib = !inHand && h === this.hand && !this.via ? Math.abs(code) / 1000 : -1;
      // Keeps time with the recording: a little quicker or slower until they agree, home smartly once his hand is there.
      const rate = lib >= 0 ? 1 / this.flightT + (lib + 0.04 - was) * 9 : this.via ? 1 / this.flightT : 1 / 0.2;
      this.flight = Math.min(1, was + clamp(rate, 0.8, 6.5) * dt);
      const u = this.flight;
      const to = palmAt(this.hand, _t2);
      const a = this.root.localToWorld(_bp.copy(this.from));
      const B = 0.46;
      if (this.via) {
        const m = this.root.localToWorld(_p1.copy(this.via).multiplyScalar(this.H));
        if (u < B) out.lerpVectors(a, m, u / B);
        else out.lerpVectors(m, to, (u - B) / (1 - B));
      } else out.lerpVectors(a, to, u);
      const floor = r + this.root.position.y;
      if (u < B) {
        const k = u / B;
        out.y = mix(a.y, floor, k * (0.72 + 0.28 * k));
      } else {
        const k = (u - B) / (1 - B);
        out.y = mix(floor, to.y, k * (1.3 - 0.3 * k));
      }
      // (Said on the picture nearest the floor, for the sound: waiting until it is past was a picture late in half of them.)
      const half = (u - was) / 2;
      hit = was + half < B && u + half >= B;
      if (u >= 1) {
        this.flight = -1;
        this.wait = 0;
      }
    } else palmAt(this.hand, out);
    if (out.y < r) out.y = r;
    return hit;
  }

  /** The middle of a palm (scene), and which way it faces. */
  palm(s: 0 | 1, out: THREE.Vector3, faces?: THREE.Vector3) {
    const b = this.bones[s ? BI.handn : BI.handp]!;
    b.getWorldQuaternion(_qa);
    faces?.copy(PALM[s]).applyQuaternion(_qa);
    // (The arcade man's hands are longer and thicker.)
    const [far, thick] = this.hands === "arcade" ? [0.064, 0.024] : [0.05, 0.012];
    return b.getWorldPosition(out).add(_v3.copy(ALONG[s]).multiplyScalar(far * this.H).addScaledVector(PALM[s], thick * this.H).applyQuaternion(_qa));
  }
  /** Reaches an arm at something (scene): as far as it goes, `k` of the way there. */
  stretch(s: 0 | 1, at: THREE.Vector3, k: number) {
    if (k < 0.02) return;
    const wrist = this.bones[s ? BI.handn : BI.handp]!.getWorldPosition(_p1);
    const sh = this.bones[s ? BI.armn : BI.armp]!.getWorldPosition(_p2);
    _p3.copy(at).sub(sh);
    // (A straight arm looks like a plank: a little short of all of it.)
    const far = 0.31 * this.H;
    if (_p3.length() > far) _p3.setLength(far);
    // On its way there it swings round in front of him: a straight line from his hip to over his head goes through his shoulder.
    wrist.sub(sh);
    const long = mix(wrist.length(), _p3.length(), k);
    const apart = 1 - wrist.dot(_p3) / (wrist.length() * _p3.length() || 1);
    _p3.lerp(wrist, 1 - k).add(_v3.set(s ? -0.35 : 0.35, 0, 1).applyQuaternion(this.root.quaternion).multiplyScalar(Math.sin(Math.PI * k) * 0.3 * this.H * clamp(apart - 0.3, 0, 1)));
    this.bend(s ? BI.armn : BI.armp, _p3.setLength(long).add(sh), true, 3);
  }
  /** Each hand (0, 1) and foot (2, 3): what was asked of it last and how fast that went, what was shown, and what is left between. */
  private flows = [0, 1, 2, 3].map(() => ({ raw: new THREE.Vector3(), rv: new THREE.Vector3(), shown: new THREE.Vector3(), v: new THREE.Vector3(), off: new THREE.Vector3(), offV: new THREE.Vector3(), on: false }));
  /** Hands have weight: when what is asked of one changes all at once (one move cutting into another), it keeps the speed it
   *  had and swings into the new one. Call it once his arms are where the game wants them. */
  flow(dt: number, snap: boolean, /** Hands turned to a ball they hold, which stay as they are. */ ball: readonly [boolean, boolean] = NO_HANDS, /** How quickly they are there. */ w = 20) {
    if (!this.solid || dt <= 0) return;
    this.carryOn(0, BI.handp, BI.armp, dt, snap, w);
    this.carryOn(1, BI.handn, BI.armn, dt, snap, w);
    this.keepOut(NO_HANDS, dt, snap);
    this.wrists(ball);
  }
  /** His arms as they were last shown, each joint on the one before it. */
  private readonly armsWere = [BI.armp, BI.forep, BI.handp, BI.armn, BI.foren, BI.handn].map((i) => [i, new THREE.Quaternion()] as const);
  private armsKnown = false;
  /**
   * No arm swings round in one picture. Asked for a ball that was just over his head by a move that has his hands at his hips, an arm went past its own
   * shoulder and came out on the other side of him. With `on` it turns at most so far a picture (radians) from where it was really seen. Call it every
   * picture, once his arms are where they are to be shown: it has to know where they were.
   */
  unwhip(on: boolean, dt: number, most = 0.6) {
    const far = most * Math.min(2, dt * 60);
    for (const [i, was] of this.armsWere) {
      const q = this.bones[i]!.quaternion;
      if (on && this.armsKnown) {
        const a = was.angleTo(q);
        if (a > far) q.copy(_q.copy(was).slerp(q, far / a));
      }
      was.copy(q);
    }
    this.armsKnown = true;
    if (on) this.root.updateWorldMatrix(true, true);
  }
  private readonly headWas = [BI.neck, BI.head].map((i) => [i, new THREE.Quaternion()] as const);
  private headKnown = false;
  private headLate = false;
  /** The same for his head: turning all the way round, what he looks at is on his other side from one picture to the next. His head comes round after his
   *  body, his eyes last. Once behind it goes on until it is there. Last of all, every picture. */
  followHead(on: boolean, dt: number, most = 0.3) {
    const far = most * Math.min(2, dt * 60), go = (on || this.headLate) && this.headKnown;
    this.headLate = false;
    for (const [i, was] of this.headWas) {
      const q = this.bones[i]!.quaternion;
      if (go) {
        const a = was.angleTo(q);
        if (a > far) q.copy(_q.copy(was).slerp(q, far / a)), (this.headLate = true);
      }
      was.copy(q);
    }
    this.headKnown = true;
    if (go) this.bones[BI.neck]!.updateWorldMatrix(false, true);
  }
  private rootWas = new THREE.Matrix4();
  private hadGround = false;
  /** A move on ground of its own puts his middle somewhere else and turns it, while he himself has not moved. What `flows`
   *  remembers is measured from there, so it is measured again: or every hand and foot would seem to have jumped, and be flung. */
  private regrounded() {
    if (!this.solid) return;
    this.root.updateWorldMatrix(true, false);
    if (this.ground || this.hadGround) {
      const by = _km.copy(this.root.matrixWorld).invert().multiply(this.rootWas);
      const turn = _m3.setFromMatrix4(by);
      for (const h of this.flows) {
        for (const v of [h.raw, h.shown]) v.multiplyScalar(this.H).applyMatrix4(by).divideScalar(this.H);
        for (const v of [h.rv, h.v, h.off, h.offV]) v.applyMatrix3(turn);
      }
    }
    this.hadGround = !!this.ground;
    this.rootWas.copy(this.root.matrixWorld);
  }
  private watch(i: number, end: number, dt: number) {
    const h = this.flows[i]!;
    const at = this.root.worldToLocal(this.bones[end]!.getWorldPosition(_p1)).divideScalar(this.H);
    if (h.on && dt > 0) h.v.copy(at).sub(h.shown).divideScalar(dt);
    else h.v.set(0, 0, 0);
    h.rv.copy(h.v);
    h.raw.copy(at);
    h.shown.copy(at);
    h.off.set(0, 0, 0);
    h.offV.set(0, 0, 0);
    h.on = true;
  }
  private carryOn(i: number, end: number, from: number, dt: number, snap: boolean, w: number, low = -9) {
    const h = this.flows[i]!;
    const at = this.root.worldToLocal(this.bones[end]!.getWorldPosition(_p1)).divideScalar(this.H);
    if (snap || !h.on) {
      h.raw.copy(at), h.shown.copy(at);
      for (const v of [h.rv, h.v, h.off, h.offV]) v.set(0, 0, 0);
      h.on = true;
      return;
    }
    // (No time has passed, the game stands still: he stays as he was shown. How fast it goes can't be said then, and nothing of it may be kept.)
    if (dt <= 0) {
      if (h.off.lengthSq() > 1e-6) this.bend(from, this.root.localToWorld(_p1.copy(at).add(h.off).multiplyScalar(this.H)), true, i < 2 ? 3 : 2);
      return;
    }
    const rv = _p2.copy(at).sub(h.raw).divideScalar(dt);
    if (_p3.copy(rv).sub(h.rv).length() > 190 * dt) {
      // From where he was and how fast it was going, to where it ought to be and how fast that goes.
      h.off.copy(h.shown).sub(h.raw);
      h.offV.copy(h.v).sub(rv);
    }
    // (Every frame, that one too: asked for something new again and again, as in a double clutch, a hand would never get back.)
    const e = Math.exp(-w * dt);
    _p3.copy(h.offV).addScaledVector(h.off, w);
    h.off.addScaledVector(_p3, dt).multiplyScalar(e);
    h.offV.addScaledVector(_p3, -w * dt).multiplyScalar(e);
    h.raw.copy(at);
    h.rv.copy(rv);
    const to = _v3.copy(at).add(h.off);
    to.y = Math.max(to.y, Math.min(low, at.y));
    h.v.copy(to).sub(h.shown).divideScalar(dt);
    h.shown.copy(to);
    if (h.off.lengthSq() > 1e-6) this.bend(from, this.root.localToWorld(_p1.copy(to).multiplyScalar(this.H)), true, i < 2 ? 3 : 2);
  }
  /** Puts a hand on a ball: the palm turned to its middle (`at`, scene) and lying on its skin, `r` away. */
  hug(s: 0 | 1, at: THREE.Vector3, r: number, k: number) {
    if (k < 0.01) return;
    const hand = this.bones[s ? BI.handn : BI.handp]!;
    this.palm(s, _p1, _p2);
    _p3.copy(at).sub(_p1);
    if (_p3.lengthSq() < 1e-8) return;
    _q.setFromUnitVectors(_p2, _p3.normalize());
    const a = 2 * Math.acos(clamp(Math.abs(_q.w), 0, 1));
    _q2.identity().slerp(_q, Math.min(1, 1.1 / Math.max(a, 0.01)) * k);
    hand.parent!.getWorldQuaternion(_qb);
    hand.quaternion.premultiply(_q.copy(_qb).invert().multiply(_q2).multiply(_qb));
    hand.updateWorldMatrix(false, true);
    this.palm(s, _p1, _p2);
    hand.getWorldPosition(_p3);
    this.bend(s ? BI.armn : BI.armp, _p3.addScaledVector(_p2.multiplyScalar(-r).add(at).sub(_p1), k), true, 3);
  }

  /** Bends a leg or arm so its end is at `to` (scene), its knee or elbow staying on the side it is on. */
  private bend(i: number, to: THREE.Vector3, foot: boolean, end = foot ? 2 : 3) {
    const { bones } = this;
    const [u, l] = [bones[i]!, bones[i + 1]!];
    const e = bones[i + end]!;
    u.getWorldPosition(_a);
    l.getWorldPosition(_b);
    e.getWorldPosition(_c);
    e.getWorldQuaternion(_qa);
    const L1 = _a.distanceTo(_b);
    const L2 = _b.distanceTo(_c);
    const D = clamp(_a.distanceTo(to), Math.abs(L1 - L2) * 1.05 + 1e-4, (L1 + L2) * 0.998);
    // Straighten or fold in the plane the limb is already in.
    _x.copy(_b).sub(_a).cross(_y.copy(_c).sub(_b));
    if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0).applyQuaternion(u.getWorldQuaternion(_q));
    _x.normalize();
    const cosB = clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1);
    const nowB = Math.acos(clamp(_y.copy(_a).sub(_b).normalize().dot(_e.copy(_c).sub(_b).normalize()), -1, 1));
    const turn = (o: THREE.Object3D, w: THREE.Quaternion) => {
      o.parent!.getWorldQuaternion(_q2);
      o.quaternion.premultiply(_q.copy(_q2).invert().multiply(w).multiply(_q2));
    };
    turn(l, _qw.setFromAxisAngle(_x, nowB - Math.acos(cosB)));
    l.updateWorldMatrix(false, true);
    e.getWorldPosition(_c);
    turn(u, _qw.setFromUnitVectors(_y.copy(_c).sub(_a).normalize(), _e.copy(to).sub(_a).normalize()));
    u.updateWorldMatrix(false, true);
    if (foot) {
      // The foot keeps the way it was pointing.
      e.parent!.getWorldQuaternion(_q2);
      e.quaternion.copy(_q2.invert().multiply(_qa));
      e.updateWorldMatrix(false, true);
    }
  }
}
const _v3 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
/** Each hand as the mesh has it: along the fingers, out of the palm, and what the fingers close about. */
const ALONG = [dirOf(BI.handp, BI.fingp), dirOf(BI.handn, BI.fingn)] as const;
const PALM = ALONG.map((a) => new THREE.Vector3(0, 0, a.x > 0 ? -1 : 1).cross(a).normalize()) as [THREE.Vector3, THREE.Vector3];
const CURL = ALONG.map((a, i) => a.clone().cross(PALM[i as 0 | 1]).normalize()) as [THREE.Vector3, THREE.Vector3];
const planted0 = (d: Drive) => d.legs < 0.5;
const _toe = [new THREE.Vector3(), new THREE.Vector3()] as const;
const _ank = [new THREE.Vector3(), new THREE.Vector3()] as const;
const _t2 = new THREE.Vector3();
const _bp = new THREE.Vector3();
const _bn = new THREE.Vector3();
const ONE = new THREE.Quaternion();
const _G = BONES.map(() => new THREE.Quaternion());
const _e = new THREE.Vector3();
const _qw = new THREE.Quaternion();
