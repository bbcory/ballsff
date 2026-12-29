/**
 * A face that moves (a career's scenes): seven moods, each with brows, lids, mouth and a small move of head and shoulders; a mouth that moves while he
 * says something; and whoever listens reacts a little. Only numbers his head's paint reads (mouth.ts, arcade.ts) and three of his bones: whoever has no
 * Face is drawn exactly as he always was, and costs nothing.
 *
 *   const face = new Face(ath, 0.3);
 *   face.feels("smile");
 *   talker.frame(dt); face.frame(dt, talker.speaking);     // once a picture, after everything else that moves him
 *
 * Blinking and glancing about are his own already (arcade.ts).
 */
import * as THREE from "three";
import { type Athlete, BI } from "./athlete";

export const MOODS = ["calm", "smile", "laugh", "worry", "annoyed", "surprised", "sad", "thinking"] as const;
export type Mood = (typeof MOODS)[number];
export const isMood = (w: string): w is Mood => (MOODS as readonly string[]).includes(w);

/** What a face is made of. Every one is 0 on somebody's own face as he was made. */
export interface Features {
  /** Corners of the mouth: up (+1 a broad smile) or down; and one corner alone, his left. */
  smile: number;
  skew: number;
  /** How far it is open (1: a laugh), how wide (0: his own, −1 a small round one), lips pressed together. */
  open: number;
  wide: number;
  press: number;
  /** Teeth seen in an open mouth: the upper row. */
  teeth: number;
  /** Brows: both up (+) or down; the inner ends up (worry, +) or down (anger, −); his left one alone, up. */
  brow: number;
  inner: number;
  one: number;
  /** Eyes: wider open (+) or narrower; the lower lid up (a real smile). */
  eyes: number;
  under: number;
  /** Shut outright (1), over any blink; happy tears down the cheeks (0 to 1). */
  shut: number;
  tears: number;
  /** Where he looks: to his left, up. */
  left: number;
  up: number;
  /** Lines: from nose to mouth, and between the brows. */
  fold: number;
  frown: number;
  /** His head: down, to his left, tipped to his left shoulder (radians); his shoulders up. */
  down: number;
  turn: number;
  tip: number;
  shoulders: number;
}
const NONE: Features = { smile: 0, skew: 0, open: 0, wide: 0, press: 0, teeth: 0, brow: 0, inner: 0, one: 0, eyes: 0, under: 0, shut: 0, tears: 0, left: 0, up: 0, fold: 0, frown: 0, down: 0, turn: 0, tip: 0, shoulders: 0 };
const KEYS = Object.keys(NONE) as (keyof Features)[];
const LOOKS: Record<Mood, Partial<Features>> = {
  calm: {},
  smile: { smile: 1, wide: 0.22, brow: 0.25, under: 0.75, fold: 0.6, tip: 0.05, down: -0.02 },
  laugh: { smile: 1, open: 0.95, wide: 0.22, teeth: 1, brow: 0.45, eyes: -0.55, under: 1, fold: 0.9, down: -0.13, tip: 0.04, shoulders: 0.35 },
  worry: { smile: -0.6, press: 0.3, wide: -0.08, brow: 0.35, inner: 1, eyes: 0.2, frown: 0.5, down: 0.06, tip: -0.05, shoulders: 0.55 },
  annoyed: { smile: -0.65, skew: -0.3, press: 0.8, brow: -0.7, inner: -1, eyes: -0.32, under: 0.35, frown: 1, fold: 0.3, down: 0.07, turn: -0.06 },
  surprised: { smile: -0.4, open: 0.9, wide: -0.48, brow: 1.3, inner: 0.15, eyes: 0.9, down: -0.07, shoulders: 0.3 },
  sad: { smile: -1.25, press: 0.15, brow: -0.05, inner: 0.95, eyes: -0.42, up: -0.6, down: 0.17, tip: 0.07, shoulders: -0.35 },
  thinking: { smile: -0.05, skew: 0.4, press: 0.6, wide: -0.12, brow: -0.1, one: 0.85, inner: -0.25, eyes: -0.18, left: 0.75, up: 0.8, frown: 0.3, down: -0.03, turn: 0.14, tip: 0.08 },
};
/** Pure: how a mood looks, `k` of it (0 to 1). */
export function lookOf(m: Mood, k = 1): Features {
  const out = { ...NONE };
  for (const f of KEYS) out[f] = (LOOKS[m][f] ?? 0) * k;
  return out;
}
/** Pure: a mouth in the middle of talking, `t` seconds in: how open, how wide. Four or five syllables a second, no two alike, and a breath now and then. */
export function says(t: number, seed: number): { open: number; wide: number } {
  const n = Math.floor(t * 4.6 + seed * 7), u = t * 4.6 + seed * 7 - n, r = (k: number) => { const v = Math.sin((n + seed * 31) * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const rest = r(3) < 0.14 ? 0.15 : 1;
  return { open: Math.sin(Math.PI * u) ** 0.8 * (0.4 + 0.45 * r(1)) * rest, wide: (r(2) - 0.62) * 0.55 };
}

/** What his head's paint offers (arcade.ts puts it there): `mouth` is curve, open, inner brow, both brows; `lips` open, curve, teeth, wide; `lines` fold, frown, one corner, press; `more` his left brow, gaze; `wet` eyes shut, tears. */
interface Paint {
  mouth: THREE.Vector4;
  eyes: THREE.Vector2;
  lips: THREE.Vector4;
  lines: THREE.Vector4;
  more: THREE.Vector3;
  wet: THREE.Vector2;
}
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** Pure: those numbers for one moment. `talk` (0 to 1): he is speaking, `say` how his mouth is just then. All zero: his own face. */
export function painted(n: Features, talk = 0, say = { open: 0, wide: 0 }) {
  const wide = n.wide * (1 - 0.4 * talk) + say.wide * talk;
  return {
    mouth: [0, 0, n.inner * (n.inner < 0 ? 0.9 : 1), n.brow] as const,
    eyes: [1 + 0.3 * n.eyes, 1 - 0.42 * n.under + 0.12 * Math.max(0, n.eyes)] as const,
    // (No teeth in a mouth drawn small: of a row only two corners would be seen.)
    // (While he talks the mood's own opening gives way to the words; its corners stay.)
    lips: [clamp(n.open * (1 - 0.45 * talk) + say.open * talk, 0, 1), clamp(n.smile * (1 - 0.15 * talk), -1, 1), Math.max(n.teeth, clamp(1.4 * say.open - 0.5, 0, 0.6) * talk) * clamp(1 + 4 * (wide + 0.1), 0, 1), wide] as const,
    lines: [n.fold, n.frown, n.skew, n.press * (1 - talk)] as const,
    more: [0.0052 * n.one, 0.0046 * n.left, 0.0034 * n.up] as const,
    wet: [clamp(n.shut, 0, 1), clamp(n.tears, 0, 1)] as const,
  };
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** How quickly a face is where it should be: nine tenths of the way in a quarter of a second. */
const QUICK = 9.5;

export class Face {
  mood: Mood = "calm";
  private want: Features = { ...NONE };
  readonly now: Features = { ...NONE };
  private readonly paints: Paint[] = [];
  private clock = 0;
  private talking = 0;
  private late: { t: number; f: Features } | null = null;
  private readonly clav: readonly [THREE.Vector3, THREE.Vector3];

  /** `moves` false: the face alone, nothing done to his head or shoulders. */
  constructor(readonly ath: Athlete, private readonly seed = 0, private readonly moves = true) {
    ath.root.traverse((o) => {
      const p = ((o as THREE.Mesh).material as THREE.Material | undefined)?.userData?.["face"] as Paint | undefined;
      if (p?.lips && !this.paints.includes(p)) this.paints.push(p);
    });
    this.clav = [ath.bones[BI.clavp]!.position.clone(), ath.bones[BI.clavn]!.position.clone()];
  }
  /** From now on he looks like that, `k` of it. */
  feels(m: Mood, k = 1) {
    (this.mood = m), (this.want = lookOf(m, k)), (this.late = null);
  }
  /** Any face at all (a scene's own). */
  wears(f: Partial<Features>) {
    (this.want = { ...NONE, ...f }), (this.late = null);
  }
  /** Somebody else says something: he takes it in, a moment later. Never with his mouth open. */
  listens(m: Mood, k = 0.5) {
    const f = lookOf(m, k);
    f.open = f.teeth = 0;
    this.mood = "calm";
    this.late = { t: 0.3 + 0.3 * this.seed, f };
  }
  /** Without the way there: for a still picture. */
  still() {
    if (this.late) (this.want = this.late.f), (this.late = null);
    Object.assign(this.now, this.want);
  }
  /** After everything else that moves him. `speaks`: his mouth goes with the words. */
  frame(dt: number, speaks = false) {
    this.clock += dt;
    if (this.late && (this.late.t -= dt) <= 0) (this.want = this.late.f), (this.late = null);
    const e = 1 - Math.exp(-QUICK * dt), n = this.now, t = this.clock;
    for (const f of KEYS) n[f] += (this.want[f] - n[f]) * e;
    this.talking += ((speaks ? 1 : 0) - this.talking) * (1 - Math.exp(-14 * dt));
    const w = this.talking < 0.002 ? 0 : this.talking, p = painted(n, w, w ? says(t, this.seed) : undefined);
    // (A laugh goes on after the words: his shoulders and his mouth shake with it.)
    const shakes = this.mood === "laugh" ? n.open * (1 - w) * Math.max(0, Math.sin(t * 1.7 + 0.6)) * Math.sin(t * 19) : 0;
    for (const k of this.paints) {
      k.mouth.set(...p.mouth), k.eyes.set(...p.eyes), k.lips.set(...p.lips), k.lines.set(...p.lines), k.more.set(...p.more), k.wet.set(...p.wet);
      if (shakes) k.lips.x = clamp(k.lips.x + 0.12 * shakes, 0, 1);
    }
    // Head and shoulders, over whatever they do already.
    if (!this.moves) return;
    const { bones, H } = this.ath;
    _q.setFromEuler(_e.set(n.down + 0.03 * w * Math.sin(t * 3.1) + 0.012 * shakes, n.turn + 0.03 * w * Math.sin(t * 1.9 + 1), n.tip, "YXZ"));
    bones[BI.head]!.quaternion.multiply(_q);
    const lift = H * (0.012 * n.shoulders + 0.0022 * shakes);
    ([BI.clavp, BI.clavn] as const).forEach((i, s) => (bones[i]!.position.copy(this.clav[s]!), (bones[i]!.position.y += lift)));
  }
}
