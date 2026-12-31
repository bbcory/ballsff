/**
 * Park · courts — the people round a court. They stand right at the fence, a few steps from the players, so they are
 * built like the players are: big head and hands, wide shoulders, a real stance. Each is put together from a pose
 * (where the joints are) and what is on his head, so there are people with their fingers in the fence, arms folded,
 * hands in a hoodie's pocket, filming on a phone, and two ways of sitting. Seven such casts near the court and three
 * plain ones for whoever stands or sits further back: ten draws at most, however many people there are. No two the same height, build
 * or colors. They shift their weight, and when it gets loud they are off the ground with their arms up.
 */
import * as THREE from "three";
import { roll, TAU, type Keep } from "./kit";

export interface Person {
  x: number;
  y: number;
  z: number;
  turn: number;
  shirt: THREE.Color;
  legs: THREE.Color;
  /** How lively he is, 0 to 1. */
  k: number;
  /** 0 on his feet, 1 sitting, 2 at the fence with his hands on it, 3 on his feet with a phone held up over the heads in front (the Cage). */
  pose: 0 | 1 | 2 | 3;
  size: number;
  /** Further back than the first row: a plainer figure will do. */
  far?: boolean;
  /** Sitting on the ground, not on a seat. */
  ground?: boolean;
}
export interface PeopleLight {
  /** w = 1: a place the light comes from (it thins with distance, `reach` feet). w = 0: a direction (the sun). */
  key: THREE.Vector4;
  keyC: THREE.Color;
  reach: number;
  shade: THREE.Color;
  rim: THREE.Color;
  haze: THREE.Color;
  thick: number;
  /** Nearer the lens than the first they are not drawn, and they are dim up to the second (a court: 13 and 40 feet). */
  fade?: [number, number];
  /** The middle of the place across and along, and how far from it haze begins (a court: 0, 47, 60). */
  mid?: [number, number, number];
}

const SKINS = ["#f0b98d", "#d99b6c", "#b57a4c", "#8f5a36", "#6b4027", "#f5c9a4"];
const HAIRS = ["#1d1730", "#3a2130", "#5b2f22", "#14112a", "#c98a3a", "#8a4a26"];

type V3 = [number, number, number];
/** Where one side's joints are; the other side is the mirror of it unless given. */
interface Arm {
  elbow: V3;
  hand: V3;
  /** How far the arm swings up when he jumps (1 = from his side to over his head). */
  raise: number;
}
interface Pose {
  /** How far the whole body is dropped (sitting). */
  drop: number;
  knee: V3;
  foot: V3;
  /** Lean of the body forward, in feet at the shoulder. */
  lean: number;
  right: Arm;
  left?: Arm;
  phone?: boolean;
}
/** (Exported for the town's standing people, scripts/city/figures.ts: the same figures, so the two can't drift.) */
export const POSES: Record<string, Pose> = {
  fence: {
    drop: 0,
    knee: [0.42, 1.62, 0.1],
    foot: [0.46, 0.2, 0],
    lean: 0.25,
    // (Fingers in the wire at his chest: up by his face they read, from behind the fence, as hands on his head.)
    right: { elbow: [1.2, 3.8, 0.6], hand: [0.85, 4.45, 1.3], raise: 0.8 },
    left: { elbow: [1.15, 3.7, 0.55], hand: [0.75, 4.15, 1.3], raise: 0.8 },
  },
  // One forearm up against the wire, leaning on it, the other hand hanging.
  prop: {
    drop: 0.06,
    knee: [0.5, 1.6, 0.2],
    foot: [0.6, 0.2, -0.15],
    lean: 0.45,
    right: { elbow: [1.35, 4.55, 0.95], hand: [0.45, 4.95, 1.35], raise: 0.3 },
    left: { elbow: [1.15, 3.55, 0.05], hand: [1.05, 2.55, 0.25], raise: 1 },
  },
  // Talking to the one beside him: a hand out, open, the other on his hip.
  talk: {
    drop: 0,
    knee: [0.48, 1.62, 0.05],
    foot: [0.66, 0.2, 0.05],
    lean: 0,
    right: { elbow: [1.3, 3.75, 0.35], hand: [1.35, 4.1, 1.15], raise: 0.9 },
    left: { elbow: [1.55, 3.85, -0.1], hand: [0.62, 3.1, 0.12], raise: 1 },
  },
  fold: {
    drop: 0,
    knee: [0.46, 1.62, 0.04],
    foot: [0.56, 0.2, 0.05],
    lean: -0.08,
    right: { elbow: [1.05, 3.7, 0.3], hand: [-0.3, 3.95, 0.72], raise: 1 },
    left: { elbow: [1.05, 3.65, 0.3], hand: [-0.42, 3.72, 0.66], raise: 1 },
  },
  film: {
    drop: 0,
    knee: [0.42, 1.62, 0.05],
    foot: [0.5, 0.2, 0],
    lean: 0.05,
    right: { elbow: [1.0, 4.35, 0.7], hand: [0.5, 5.3, 1.0], raise: 0.2 },
    left: { elbow: [1.1, 3.75, -0.05], hand: [0.95, 2.95, 0.25], raise: 1 },
    phone: true,
  },
  pocket: {
    drop: 0,
    knee: [0.44, 1.62, 0.05],
    foot: [0.54, 0.2, 0.02],
    lean: 0,
    right: { elbow: [1.12, 3.72, -0.12], hand: [0.72, 3.25, 0.5], raise: 1 },
  },
  sitA: {
    drop: 1.52,
    knee: [0.5, 3.05, 1.42],
    foot: [0.52, 1.72, 1.5],
    lean: 0.75,
    right: { elbow: [0.95, 4.0, 0.95], hand: [0.3, 3.55, 1.5], raise: 0.9 },
  },
  sitB: {
    drop: 1.52,
    knee: [0.62, 3.05, 1.4],
    foot: [0.74, 1.72, 1.62],
    lean: -0.2,
    right: { elbow: [1.08, 3.72, 0.34], hand: [0.62, 3.3, 1.08], raise: 1 },
  },
  // A phone held up over the heads in front, the other hand in a pocket.
  up: {
    drop: 0,
    knee: [0.42, 1.62, 0.05],
    foot: [0.5, 0.2, 0],
    lean: 0.05,
    right: { elbow: [1.02, 5.55, 0.42], hand: [0.72, 6.6, 0.72], raise: 0.1 },
    left: { elbow: [1.12, 3.72, -0.12], hand: [0.72, 3.25, 0.5], raise: 1 },
    phone: true,
  },
  // Hands on a low rail.
  rail: {
    drop: 0,
    knee: [0.44, 1.62, 0.08],
    foot: [0.52, 0.2, -0.1],
    lean: 0.3,
    right: { elbow: [1.05, 3.9, 0.55], hand: [0.8, 3.5, 1.1], raise: 0.9 },
  },
  // Both hands together in front: claps when it gets loud (raise 2 is the mark of it, see the shader).
  clap: {
    drop: 0,
    knee: [0.44, 1.62, 0.05],
    foot: [0.55, 0.2, 0.02],
    lean: 0.08,
    right: { elbow: [1.08, 3.75, 0.45], hand: [0.2, 4.3, 1.05], raise: 2 },
  },
  // A hand on one hip, the other arm hanging.
  hip: {
    drop: 0,
    knee: [0.5, 1.62, 0.05],
    foot: [0.72, 0.2, 0.05],
    lean: -0.05,
    right: { elbow: [1.6, 3.85, -0.1], hand: [0.66, 3.05, 0.1], raise: 1 },
    left: { elbow: [1.12, 3.6, 0], hand: [1.05, 2.6, 0.2], raise: 1 },
  },
  // Right over the rail on his forearms.
  lean: {
    drop: 0.25,
    knee: [0.46, 1.55, 0.35],
    foot: [0.5, 0.2, -0.3],
    lean: 1.05,
    right: { elbow: [1.05, 3.55, 1.45], hand: [-0.15, 3.7, 1.75], raise: 0.3 },
    left: { elbow: [1.0, 3.5, 1.4], hand: [0.2, 3.55, 1.8], raise: 0.3 },
  },
  // On the ground, knees up, arms round them.
  sitG: {
    drop: 2.75,
    knee: [0.46, 4.15, 1.25],
    foot: [0.5, 2.95, 2.2],
    lean: 0.55,
    right: { elbow: [0.98, 3.75, 0.75], hand: [0.38, 4.05, 1.4], raise: 0.9 },
  },
};
type Head = "hood" | "cap" | "short" | "big" | "beanie" | "back" | "sun";

/** One figure. Parts: 0 top, 1 skin, 2 hair, 3 legs, 4 shoes, 5 dark (eyes, phone), 6 lit, 7 a second cloth (cap, tee). */
/** `beach` = dressed for the sun: shorts, bare arms, nothing under the top, sunglasses on some. */
/**
 * Every figure already made, by what it is: its points, kept for the next place that opens. Making one is a few
 * hundred small shapes put together, and every place asked for the same dozen again each time it opened. (Only the
 * numbers are kept: each place still gets a shape of its own to hang its people's colors on and to let go.)
 */
const MADE = new Map<
  string,
  Record<"position" | "normal" | "aPart" | "aArm", THREE.BufferAttribute>
>();
function figure(pose: string, head: Head, fine: boolean, beach = false): THREE.BufferGeometry {
  const key = `${pose}|${head}|${fine}|${beach}`;
  let made = MADE.get(key);
  if (!made) {
    const g = shape(POSES[pose]!, head, fine, beach);
    made = {
      position: g.getAttribute("position") as THREE.BufferAttribute,
      normal: g.getAttribute("normal") as THREE.BufferAttribute,
      aPart: g.getAttribute("aPart") as THREE.BufferAttribute,
      aArm: g.getAttribute("aArm") as THREE.BufferAttribute,
    };
    MADE.set(key, made);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(made))
    g.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize));
  return g;
}
export function shape(pose: Pose, head: Head, fine: boolean, beach = false): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const part: number[] = [];
  const arm: number[] = [];
  const pivot = 4.72 - pose.drop;
  // (The near ones' heads are a man's, not a doll's: everything on it made smaller about the neck.)
  let small: [number, number, number] | null = null;
  /** Where his mouth is, so that it can open (kept in the pivot's place, as a minus number). */
  let lips = 0;
  const put = (g0: THREE.BufferGeometry, p: number, side = 0, raise = 0) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    if (small) g.translate(-small[0], -small[1], -small[2]).scale(0.87, 0.87, 0.87).translate(...small);
    pos.push(...(g.getAttribute("position").array as unknown as number[]));
    nor.push(...(g.getAttribute("normal").array as unknown as number[]));
    for (let i = 0; i < g.getAttribute("position").count; i++) {
      part.push(p);
      arm.push(side * raise, lips || pivot);
    }
    if (g !== g0) g.dispose();
    g0.dispose();
  };
  const seg = fine ? 12 : 5;
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  /** A fat tapered limb from a to b, with a ball at the far end so joints are round. */
  const limb = (
    a: V3,
    b: V3,
    r0: number,
    r1: number,
    p: number,
    side = 0,
    raise = 0,
    joint = fine,
  ) => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    const g = new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1, true);
    g.applyQuaternion(q.setFromUnitVectors(up, d.clone().normalize()));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    put(g, p, side, raise);
    if (joint) put(new THREE.SphereGeometry(r1, seg, fine ? 6 : 3).translate(...b), p, side, raise);
  };
  const ball = (r: number, at: V3, p: number, s: V3 = [1, 1, 1], side = 0, raise = 0) =>
    put(
      new THREE.SphereGeometry(r, seg, fine ? 8 : 4).scale(...s).translate(...at),
      p,
      side,
      raise,
    );
  const D = pose.drop;
  const hipY = 3.05 - D;
  const sh = 4.72 - D;
  const L = pose.lean;

  // Legs: thigh, shin, a big shoe.
  for (const s of [-1, 1]) {
    const hip: V3 = [s * 0.36, hipY, 0];
    const knee: V3 = [s * pose.knee[0], pose.knee[1] - D, pose.knee[2]];
    const foot: V3 = [s * pose.foot[0], pose.foot[1] + (D ? -D : 0) + (D ? 0 : 0), pose.foot[2]];
    limb(hip, knee, fine ? 0.34 : 0.4, fine ? 0.24 : 0.31, 3);
    limb(knee, [foot[0], foot[1] + 0.22, foot[2]], fine ? 0.23 : 0.3, fine ? 0.17 : 0.24, beach ? 1 : 3, 0, 0, false);
    put(
      new THREE.SphereGeometry(0.36, seg, fine ? 5 : 3)
        .scale(0.95, 0.62, 1.7)
        .translate(foot[0], foot[1] + 0.02, foot[2] + 0.22),
      4,
    );
  }
  // The body: hips, a waist, a chest wider than both, shoulders with some round to them.
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  const hood = head === "hood";
  const body = new THREE.LatheGeometry(
    fine
      ? [
          V(0.05, -0.12),
          V(0.6, -0.05),
          V(0.66, 0.35),
          V(hood ? 0.7 : 0.6, 0.8),
          V(0.84, 1.45),
          V(0.8, 1.72),
          V(0.42, 1.92),
          V(0.24, 2.0),
        ]
      : [V(0.05, -0.1), V(0.64, 0), V(0.62, 0.8), V(0.84, 1.5), V(0.3, 2.0)],
    seg,
  ).scale(fine ? 1.0 : 1.14, 1, fine ? 0.64 : 0.74);
  // (Leaning: the top of it goes forward.)
  const bp = body.getAttribute("position");
  for (let i = 0; i < bp.count; i++) bp.setZ(i, bp.getZ(i) + (bp.getY(i) / 2) * L);
  put(body.translate(0, hipY - 0.1, 0), 0);
  const SW = fine ? 0.82 : 0.94;
  for (const s of [-1, 1]) ball(fine ? 0.24 : 0.36, [s * (fine ? 0.76 : 0.9), sh, L * 0.82], 0, [1, 0.9, 0.95]);
  if (hood && fine) {
    // The pocket across the front, and the hood lying on the shoulders.
    put(
      new THREE.SphereGeometry(0.5, seg, 4)
        .scale(1.15, 0.5, 0.42)
        .translate(0, hipY + 0.62, 0.42 + L * 0.3),
      0,
    );
    ball(0.5, [0, sh + 0.18, L - 0.34], 0, [1.25, 0.7, 0.9]);
  } else if (fine && head !== "back" && !beach) {
    // A jacket, not a bubble: open over a tee, a collar, two lapels' edges and a band at its hem.
    put(new THREE.BoxGeometry(0.28, 1.25, 0.08).translate(0, hipY + 1.2, 0.5 + L * 0.62), 7);
    for (const s of [-1, 1])
      put(new THREE.BoxGeometry(0.06, 1.3, 0.1).rotateZ(-s * 0.1).translate(s * 0.19, hipY + 1.22, 0.52 + L * 0.62), 5);
    put(new THREE.TorusGeometry(0.34, 0.085, 4, 12).rotateX(Math.PI / 2 - 0.15).scale(1.2, 1, 0.9).translate(0, sh + 0.2, L * 0.9), 0);
    put(new THREE.TorusGeometry(0.6, 0.06, 4, 18).rotateX(Math.PI / 2).scale(1.08, 1, 0.7).translate(0, hipY + 0.14, 0.02), 5);
  }
  // Arms: sleeve to the elbow, forearm, a big hand.
  for (const s of [-1, 1]) {
    const a = s > 0 ? pose.right : (pose.left ?? pose.right);
    const m = (v: V3): V3 => [s * v[0], v[1] - D, v[2] + (v[1] > 4 ? L * 0.5 : 0)];
    const S: V3 = [s * SW, sh, L * 0.82];
    const E = m(a.elbow);
    const H = m(a.hand);
    // (Arms folded or crossed stay so: swung up they made an X over the head. Never swung past straight up: an arm already held forward went on over and put the hand on, or through, his head.)
    const raise = a.raise > 1.5 ? a.raise : a.hand[0] < 0.35 ? 0.04 : Math.min(a.raise, Math.max(0.04, Math.PI - 0.4 - Math.atan2(H[2] - S[2], S[1] - H[1])) / 2.5);
    // (In the sun: a vest on some, short sleeves on the rest.) The near ones have a man's arm: thick at the shoulder, thin at
    // the wrist, and a flat hand with a thumb. Tubes with a ball on the end made dolls of them.
    const [r0, r1, r2, r3] = fine ? [0.22, 0.155, 0.15, 0.095] : [0.32, 0.26, 0.25, 0.2];
    limb(S, E, r0, r1, beach && (head === "big" || head === "back") ? 1 : 0, s, raise);
    limb(E, H, r2, r3, beach || head === "big" || head === "cap" ? 1 : 0, s, raise, false);
    if (fine) {
      const along = new THREE.Vector3(...H).sub(new THREE.Vector3(...E)).normalize();
      const turned = q.setFromUnitVectors(up, along).clone();
      const at = new THREE.Vector3(...H).addScaledVector(along, 0.16);
      put(new THREE.SphereGeometry(0.185, seg, 6).scale(0.62, 1.15, 0.9).applyQuaternion(turned).translate(at.x, at.y, at.z), 1, s, raise);
      limb(H, [H[0] - s * 0.04 + along.x * 0.14, H[1] + along.y * 0.14 + 0.05, H[2] + along.z * 0.14 + 0.17], 0.08, 0.055, 1, s, raise, true);
    } else ball(0.25, H, 1, [1, 1, 1.1], s, raise);
    if (pose.phone && s > 0) {
      // The phone, its back to the court and its light on.
      put(
        new THREE.BoxGeometry(0.4, 0.74, 0.1).translate(H[0] - 0.05, H[1] + 0.34, H[2] + 0.18),
        5,
        s,
        raise,
      );
      // (Held up over a crowd it is seen from the far end of the court: its light is drawn bigger.)
      put(
        new THREE.CircleGeometry(pose === POSES["up"] ? 0.2 : 0.1, 6).translate(H[0] + 0.03, H[1] + 0.56, H[2] + 0.24),
        6,
        s,
        raise,
      );
    }
  }
  // Neck and head: big, a little forward, with ears, a nose and a brow.
  const hy = sh + 1.02;
  const hz = L + 0.06;
  limb([0, sh + 0.1, L * 0.9], [0, sh + 0.5, hz], fine ? 0.2 : 0.26, fine ? 0.18 : 0.24, 1, 0, 0, false);
  if (fine) small = [0, sh + 0.42, hz];
  ball(0.62, [0, hy, hz], 1, [0.94, 1.04, 0.96]);
  if (fine) {
    for (const s of [-1, 1]) {
      ball(0.14, [s * 0.58, hy - 0.04, hz - 0.02], 1, [0.5, 1, 0.8]);
      // (A white round the eye: he is looking at something, not two holes.)
      put(new THREE.CircleGeometry(0.115, 8).scale(1.25, 0.9, 1).translate(s * 0.23, hy + 0.02, hz + 0.58), 4);
      put(new THREE.CircleGeometry(0.066, 8).translate(s * 0.215, hy + 0.02, hz + 0.6), 5);
      put(
        new THREE.BoxGeometry(0.24, 0.06, 0.06)
          .rotateZ(s * 0.12)
          .translate(s * 0.24, hy + 0.23, hz + 0.57),
        5,
      );
    }
    ball(0.1, [0, hy - 0.1, hz + 0.6], 1, [0.9, 0.8, 1]);
    lips = -(sh + 0.42 + (hy - 0.31 - sh - 0.42) * 0.87);
    put(new THREE.BoxGeometry(0.22, 0.055, 0.05).translate(0, hy - 0.31, hz + 0.56), 5);
    lips = 0;
  }
  const dome = (r: number, part0: number, squash = 1, tilt = -0.25, cut = 0.5) =>
    put(
      new THREE.SphereGeometry(r, seg, fine ? 4 : 3, 0, TAU, 0, Math.PI * cut)
        .scale(1, squash, 1)
        .rotateX(tilt)
        .translate(0, hy + 0.05, hz - 0.02),
      part0,
    );
  if (beach && fine && (head === "cap" || head === "sun" || head === "big")) {
    // Sunglasses: one dark bar across both eyes.
    put(new THREE.BoxGeometry(0.98, 0.26, 0.1).translate(0, hy + 0.03, hz + 0.56), 5);
  }
  if (head === "sun") {
    // A sun hat: a low crown and a wide soft brim.
    dome(0.66, 7, 0.8, -0.1);
    put(
      new THREE.CylinderGeometry(1.25, 1.32, 0.08, fine ? 12 : 6)
        .rotateX(0.1)
        .translate(0, hy + 0.3, hz),
      7,
    );
  } else if (head === "hood") {
    // Up over the head, the face looking out of it.
    ball(0.8, [0, hy + 0.1, hz - 0.25], 0, [0.94, 1.06, 1]);
    if (fine) {
      // (From behind it was a bare ball in his shirt's color. A hood has a seam over the crown, a soft point hanging
      // back off it and a neck: a dark line, a fold, and the gap under it.)
      put(new THREE.TorusGeometry(0.815, 0.065, 4, 20, Math.PI * 1.05).rotateY(Math.PI / 2).rotateX(-0.12).scale(1, 1.06, 1).translate(0, hy + 0.1, hz - 0.25), 7);
      put(new THREE.ConeGeometry(0.46, 0.8, seg).rotateX(-2.35).scale(1.25, 1, 0.8).translate(0, hy - 0.12, hz - 0.92), 0);
      put(new THREE.TorusGeometry(0.56, 0.035, 4, 18, Math.PI).rotateX(Math.PI / 2 + 0.25).rotateY(Math.PI).translate(0, hy - 0.5, hz - 0.3), 5);
    }
    put(
      new THREE.TorusGeometry(0.62, 0.15, fine ? 6 : 4, fine ? 14 : 7)
        .scale(1, 1.08, 1)
        .translate(0, hy + 0.03, hz + 0.26),
      0,
    );
  } else if (head === "cap" || head === "back") {
    dome(0.66, 7, 0.95, -0.12);
    const bill = new THREE.CylinderGeometry(
      0.52,
      0.52,
      0.07,
      fine ? 8 : 5,
      1,
      false,
      -Math.PI / 2,
      Math.PI,
    ).scale(1, 1, 1.25);
    put(
      head === "back"
        ? bill.rotateY(Math.PI).translate(0, hy + 0.2, hz - 0.5)
        : bill.rotateX(0.12).translate(0, hy + 0.22, hz + 0.46),
      7,
    );
    dome(0.64, 2, 0.8, -1.0, 0.36);
  } else if (head === "short") dome(0.67, 2, 1.02, -0.3, 0.52);
  else if (head === "big") {
    ball(0.86, [0, hy + 0.3, hz - 0.2], 2, [1.06, 0.95, 0.92]);
  } else {
    // A beanie with a fat fold and a bobble.
    dome(0.68, 7, 1.25, -0.2, 0.5);
    put(
      new THREE.TorusGeometry(0.66, 0.13, 5, fine ? 10 : 6)
        .rotateX(Math.PI / 2 - 0.2)
        .translate(0, hy + 0.12, hz - 0.03),
      7,
    );
    if (fine) ball(0.17, [0, hy + 0.95, hz - 0.2], 7);
  }
  small = null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute("aArm", new THREE.Float32BufferAttribute(arm, 2));
  return g;
}

/** Near the court, then (the last two) further back. */
const STREET: { pose: keyof typeof POSES; head: Head; fine: boolean; for: 0 | 1 | 2 | 3 }[] = [
  { pose: "fence", head: "hood", fine: true, for: 2 },
  { pose: "prop", head: "big", fine: true, for: 2 },
  { pose: "clap", head: "short", fine: true, for: 0 },
  { pose: "talk", head: "hood", fine: true, for: 0 },
  { pose: "clap", head: "cap", fine: false, for: 0 },
  { pose: "fold", head: "cap", fine: true, for: 0 },
  { pose: "film", head: "short", fine: true, for: 0 },
  { pose: "pocket", head: "beanie", fine: true, for: 0 },
  { pose: "sitA", head: "back", fine: true, for: 1 },
  { pose: "sitB", head: "beanie", fine: true, for: 1 },
  { pose: "fold", head: "short", fine: false, for: 0 },
  { pose: "pocket", head: "cap", fine: false, for: 0 },
  { pose: "sitB", head: "short", fine: false, for: 1 },
  // (Only for whoever is asked to hold a phone up: a plain figure, he stands behind the first row.)
  { pose: "up", head: "cap", fine: false, for: 3 },
];
/** The same for a place in the sun. */
const BEACH: typeof STREET = [
  { pose: "rail", head: "sun", fine: true, for: 2 },
  { pose: "rail", head: "big", fine: true, for: 2 },
  { pose: "lean", head: "cap", fine: true, for: 2 },
  { pose: "clap", head: "short", fine: true, for: 0 },
  { pose: "hip", head: "big", fine: true, for: 0 },
  { pose: "clap", head: "sun", fine: false, for: 0 },
  { pose: "fold", head: "cap", fine: true, for: 0 },
  { pose: "film", head: "short", fine: true, for: 0 },
  { pose: "pocket", head: "sun", fine: true, for: 0 },
  { pose: "sitG", head: "back", fine: true, for: 1 },
  { pose: "sitB", head: "big", fine: true, for: 1 },
  { pose: "fold", head: "short", fine: false, for: 0 },
  { pose: "pocket", head: "cap", fine: false, for: 0 },
  { pose: "sitB", head: "short", fine: false, for: 1 },
  { pose: "up", head: "short", fine: false, for: 3 },
];

export class People {
  readonly group = new THREE.Group();
  /** `climb` = 0 to 1: the ones at the fence pull themselves up it (a huge play). */
  readonly u = {
    t: { value: 0 },
    loud: { value: 0 },
    hush: { value: 0 },
    climb: { value: 0 },
    /** x, 0 to 1: the keen ones at the fence stay up on it; y: only those this far from the middle across (the Cage: its side fences). */
    hang: { value: new THREE.Vector2(0, 0) },
    /** Where the ball is (x, z), and whether anybody is to watch it (1). */
    look: { value: new THREE.Vector3(0, 0, 0) },
    /** The last big play: when (on `t`), and what (1 a dunk, 2 ankles, 3 a block). */
    hit: { value: new THREE.Vector2(-99, 0) },
    /** Nobody standing nearer the ends than this is drawn (see `between`). */
    cut: { value: new THREE.Vector2(-1e9, 1e9) },
  };
  private list: THREE.InstancedMesh[] = [];

  /** `plain` = a weak phone: everybody is one of the two plain figures (or sits). */
  constructor(
    all: Person[],
    light: PeopleLight,
    keep: Keep,
    seed = 7,
    plain = false,
    /** Dressed for the sun. */
    beach = false,
  ) {
    const CASTS = beach ? BEACH : STREET;
    const rnd = roll(seed);
    const mat = keep(this.mat(light));
    const hands: Person[][] = CASTS.map(() => []);
    for (const p of all) {
      const far = p.far || plain;
      const every = CASTS.map((c, i) => [c, i] as const);
      // (Whoever sits further back is a plainer figure too.)
      const seats = every.filter(([c]) => c.for === 1);
      const near = seats.filter(([c]) => c.fine === !far);
      const sits = near.length ? near : seats;
      const asked = sits.filter(([c]) => (c.pose === "sitG") === !!p.ground);
      const fit =
        p.pose === 1
          ? asked.length
            ? asked
            : sits
          : every.filter(([c]) => (p.pose === 3 ? c.for === 3 : far ? !c.fine && c.for !== 3 && c.for !== 1 : c.for === p.pose));
      hands[fit[Math.floor(rnd() * fit.length)]![1]]!.push(p);
    }
    hands.forEach((h, ci) => {
      if (!h.length) return;
      // Shuffled: a phone that must draw fewer loses a few from everywhere.
      for (let j = h.length - 1; j > 0; j--) {
        const k = Math.floor(rnd() * (j + 1));
        [h[j], h[k]] = [h[k]!, h[j]!];
      }
      const c = CASTS[ci]!;
      const g = keep(figure(c.pose, c.head, c.fine && !plain, beach));
      const n = h.length;
      const im = new THREE.InstancedMesh(g, mat, n);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0);
      const shirt = new Float32Array(n * 3);
      const legs = new Float32Array(n * 3);
      const skin = new Float32Array(n * 3);
      const hair = new Float32Array(n * 3);
      const mood = new Float32Array(n * 4);
      const col = new THREE.Color();
      h.forEach((f, i) => {
        // Tall and slight, short and broad, and everything between.
        const wide = f.size * (0.86 + rnd() * 0.36);
        im.setMatrixAt(
          i,
          m4.compose(
            new THREE.Vector3(f.x, f.y, f.z),
            q.setFromAxisAngle(up, f.turn),
            new THREE.Vector3(wide, f.size, wide * (0.92 + rnd() * 0.16)),
          ),
        );
        f.shirt.toArray(shirt, i * 3);
        f.legs.toArray(legs, i * 3);
        col.set(SKINS[Math.floor(rnd() * SKINS.length)]!).toArray(skin, i * 3);
        col.set(HAIRS[Math.floor(rnd() * HAIRS.length)]!).toArray(hair, i * 3);
        mood.set([f.k, rnd(), f.pose, rnd()], i * 4);
      });
      g.setAttribute("aShirt", new THREE.InstancedBufferAttribute(shirt, 3));
      g.setAttribute("aLegs", new THREE.InstancedBufferAttribute(legs, 3));
      g.setAttribute("aSkin", new THREE.InstancedBufferAttribute(skin, 3));
      g.setAttribute("aHair", new THREE.InstancedBufferAttribute(hair, 3));
      g.setAttribute("aMood", new THREE.InstancedBufferAttribute(mood, 4));
      im.frustumCulled = false;
      keep(im);
      this.list.push(im);
      this.group.add(im);
    });
  }

  private mat(l: PeopleLight) {
    return new THREE.ShaderMaterial({
      uniforms: {
        ...this.u,
        key: { value: l.key },
        keyC: { value: l.keyC },
        reach: { value: l.reach },
        shade: { value: l.shade },
        rim: { value: l.rim },
        haze: { value: l.haze },
        thick: { value: l.thick },
        fade: { value: new THREE.Vector2(...(l.fade ?? [13, 40])) },
        mid: { value: new THREE.Vector3(...(l.mid ?? [0, 47, 60])) },
      },
      vertexShader: `
      uniform float t; uniform float loud; uniform float hush; uniform float climb; uniform vec3 look; uniform vec2 hit; uniform vec2 hang; uniform vec4 key; uniform float reach; uniform vec2 cut;
      attribute float aPart; attribute vec2 aArm; attribute vec3 aSkin; attribute vec3 aHair; attribute vec3 aShirt; attribute vec3 aLegs; attribute vec4 aMood;
      varying vec3 vC; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying float vK; varying float vLit;
      void main() {
        vec3 p = position; vec3 n = normal;
        float ph = aMood.y * 6.2832;
        float sit = step(0.5, aMood.z) * step(aMood.z, 1.5);
        float grip = step(1.5, aMood.z) * step(aMood.z, 2.5);
        float up = clamp(aMood.x * loud * 1.4, 0.0, 1.0) * (1.0 - hush);
        float beat = abs(sin(t * (2.4 + loud * 3.8) + ph));
        float own = fract(aMood.y * 7.31 + aMood.w * 3.17);
        // A big play: each takes it up in his own time (up to half a second late), in one of four ways, and lets it go.
        float age = t - hit.x - fract(own * 11.3) * 0.5;
        float env = smoothstep(0.0, 0.18, age) * (1.0 - smoothstep(1.3, 2.3, age)) * step(0.5, hit.y);
        float way = mod(floor(own * 23.0) + hit.y, 4.0);
        float cheer = step(way, 0.5), pump = step(0.5, way) * step(way, 1.5), back = step(1.5, way) * step(way, 2.5), bent = step(2.5, way);
        up = mix(up, cheer + pump * step(0.0, aArm.x), env);
        // No two stand alike: each arm held a little higher or lower than the next man's, and his head turned his own way.
        if (aArm.x != 0.0 && abs(aArm.x) <= 1.5 && aMood.z < 1.5) {
          float o = (fract(own * (aArm.x > 0.0 ? 5.7 : 9.2)) - 0.6) * 0.5 * (1.0 - up);
          vec3 pv0 = vec3(sign(aArm.x) * 0.94, aArm.y, 0.0);
          float far0 = smoothstep(0.0, 0.7, distance(position, pv0));
          float c0 = cos(-o * far0), s0 = sin(-o * far0);
          p -= pv0;
          p.yz = vec2(p.y * c0 - p.z * s0, p.y * s0 + p.z * c0);
          n.yz = vec2(n.y * c0 - n.z * s0, n.y * s0 + n.z * c0);
          p += pv0;
        } else if (aArm.x == 0.0) {
          // (Above the neck: everything but the arms turns with it, the hat too.)
          float neck = smoothstep(5.0, 5.3, position.y + sit * 1.52);
          float y0 = (own - 0.5) * mix(1.1, 0.25, look.z) + sin(t * 0.37 + ph * 3.0) * 0.2 * (1.0 - look.z);
          float c1 = cos(y0 * neck), s1 = sin(y0 * neck);
          p.xz = vec2(p.x * c1 + p.z * s1, p.z * c1 - p.x * s1);
          n.xz = vec2(n.x * c1 + n.z * s1, n.z * c1 - n.x * s1);
        }
        if (abs(aArm.x) > 1.5) {
          // His hands beat together for as long as it is loud.
          p.x -= sign(aArm.x) * 0.22 * (0.5 + 0.5 * sin(t * 13.0 + ph)) * smoothstep(0.35, 1.0, position.z) * clamp(loud * 3.0, 0.0, 1.0) * (1.0 - hush);
        } else if (aArm.x != 0.0) {
          // Arms go up over the head when it is good; one in four keeps a hand down.
          float a = up * 2.5 * abs(aArm.x) * (aMood.w > 0.75 && aArm.x < 0.0 ? 0.25 : 1.0) * (0.85 + 0.15 * sin(t * 9.0 + ph));
          vec3 pv = vec3(sign(aArm.x) * 0.86, aArm.y, 0.0);
          float cs = cos(-a), sn = sin(-a);
          p -= pv;
          p.yz = vec2(p.y * cs - p.z * sn, p.y * sn + p.z * cs);
          n.yz = vec2(n.y * cs - n.z * sn, n.y * sn + n.z * cs);
          // (And out, in a V: hands beside the head, never on it.)
          p.x += sign(aArm.x) * min(a * 0.22, 0.45) * smoothstep(0.0, 1.0, length(p.yz));
          p += pv;
        }
        // The other two ways: thrown back with his arms out wide ("no way!"), or doubled over with them in front.
        if (aArm.x != 0.0 && abs(aArm.x) <= 1.5) {
          vec3 pv2 = vec3(sign(aArm.x) * 0.82, aArm.y, 0.0);
          vec3 q2 = p - pv2;
          float far2 = smoothstep(0.0, 0.7, length(q2));
          float out2 = sign(aArm.x) * back * env * 1.1 * far2;
          float c2 = cos(out2), s2 = sin(out2);
          q2.xy = vec2(q2.x * c2 - q2.y * s2, q2.x * s2 + q2.y * c2);
          float fw = bent * env * 0.8 * far2;
          q2.yz = vec2(q2.y * cos(fw) + q2.z * sin(fw), q2.z * cos(fw) - q2.y * sin(fw));
          p = q2 + pv2;
        }
        // (His mouth opens.)
        if (aArm.y < 0.0) p.y = -aArm.y + (p.y + aArm.y) * (1.0 + 3.6 * env);
        float over = smoothstep(2.6, 4.6, p.y + sit * 1.52);
        p.z += over * env * (bent * 0.45 - back * 0.3);
        p.x += over * env * pump * 0.2 * sin(t * 7.0 + ph);
        p.y += env * cheer * 0.45 * beat * step(0.5, position.y);
        // They watch the ball: the head round to it, the shoulders a little after (not the hands of somebody holding the wire).
        if (look.z > 0.5) {
          vec3 d = vec3(look.x - instanceMatrix[3].x, 0.0, look.y - instanceMatrix[3].z);
          float yaw = clamp(atan(dot(d, normalize(instanceMatrix[0].xyz)), dot(d, normalize(instanceMatrix[2].xyz))), -1.15, 1.15);
          float neck = smoothstep(5.0, 5.3, position.y + sit * 1.52) * step(abs(aArm.x), 0.0001);
          // (Some of them turn to the man beside them for a while and talk, until something happens.)
          float chat = step(0.68, fract(own * 5.9)) * smoothstep(0.0, 0.35, sin(t * 0.31 + ph * 2.0)) * (1.0 - env) * (1.0 - clamp(up * 2.0, 0.0, 1.0));
          yaw = mix(yaw, fract(own * 13.1) < 0.5 ? -1.05 : 1.05, chat);
          float turn = yaw * (0.28 * smoothstep(2.9, 4.6, position.y + sit * 1.52) * (1.0 - grip) + (0.6 + 0.35 * own) * neck);
          float c3 = cos(turn), s3 = sin(turn);
          p.xz = vec2(p.x * c3 + p.z * s3, p.z * c3 - p.x * s3);
          n.xz = vec2(n.x * c3 + n.z * s3, n.z * c3 - n.x * s3);
        }
        // Weight from foot to foot; a nod of the head; bouncing when it is good; up off the seat for a big one.
        float high = max(position.y - 0.5, 0.0);
        float sway = sin(t * 1.2 + ph) * 0.03 * (1.0 - hush * 0.7) + sin(t * 5.2 + ph) * 0.045 * up;
        p.x += high * sway;
        p.z += high * 0.02 * sin(t * 0.8 + ph * 2.0);
        p.y += beat * (0.04 * aMood.x + up * (0.7 - sit * 0.3)) * step(0.5, position.y) + sit * up * 0.7;
        // The fence gives a foot: the keen ones pull themselves up it.
        p.y += grip * max(climb, hang.x * step(hang.y, abs(instanceMatrix[3].x))) * step(0.45, aMood.w) * (1.2 + aMood.y * 1.6);
        vec4 w = modelMatrix * (instanceMatrix * vec4(p, 1.0));
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * n));
        vec3 to = key.xyz - w.xyz * key.w;
        vL = normalize(to);
        vK = key.w > 0.5 ? 1.0 / (1.0 + dot(to, to) / (reach * reach)) : 1.0;
        vLit = step(5.5, aPart) * step(aPart, 6.5);
        vC = aPart < 0.5 ? aShirt : aPart < 1.5 ? aSkin : aPart < 2.5 ? aHair : aPart < 3.5 ? aLegs : aPart < 4.5 ? vec3(0.8, 0.8, 0.86) : aPart < 5.5 ? vec3(0.035, 0.03, 0.08) : aPart < 6.5 ? vec3(1.0) : mix(aLegs, vec3(0.9, 0.88, 0.84), step(0.5, aMood.w));
        // Never as loud as a jersey: the color of what they wear is held back a little.
        if (aPart < 0.5 || aPart > 6.5) vC = mix(vec3(dot(vC, vec3(0.3, 0.6, 0.1))), vC, 0.74);
        // Darker toward the feet and under the chin: where the light doesn't get.
        vC *= 0.62 + 0.38 * smoothstep(0.2, 3.2, position.y);
        gl_Position = projectionMatrix * viewMatrix * w;
        // (Somebody the camera has gone behind: put out of the picture altogether.)
        float along = instanceMatrix[3].z;
        if (along < cut.x || along > cut.y) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
      fragmentShader: `
      uniform vec2 fade; uniform vec3 mid; uniform vec3 keyC; uniform vec3 shade; uniform vec3 rim; uniform vec3 haze; uniform float thick; uniform float loud;
      varying vec3 vC; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying float vK; varying float vLit;
      void main() {
        float near = distance(cameraPosition, vW);
        // Whoever stands right in front of the lens is not there.
        if (near < fade.x) discard;
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        // Cloth: two soft steps, nothing shines.
        float k = smoothstep(-0.4, 0.7, dot(n, vL));
        vec3 c = vC * (shade + keyC * k * vK);
        float edge = pow(1.0 - abs(dot(n, v)), 2.4) * smoothstep(-0.3, 0.5, n.y);
        c += rim * edge * (0.6 + loud * 0.5);
        c = mix(c, vec3(1.5, 1.55, 1.7), vLit);
        float far = max(length(vW.xz - mid.xy) - mid.z, 0.0);
        c = mix(c, haze, 1.0 - exp(-far * thick));
        c *= 0.35 + 0.65 * smoothstep(fade.x, fade.y, near);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
  }

  /** Heads follow this. */
  watch(x: number, z: number) {
    this.u.look.value.set(x, z, 1);
  }
  /** Something to shout about, each in his own way and in his own time. */
  react(kind: 1 | 2 | 3) {
    this.u.hit.value.set(this.u.t.value, kind);
  }
  /** `climb` eases in and out by itself. */
  tick(t: number, loud: number, hush: number, climb = 0) {
    const u = this.u;
    u.t.value = t;
    u.loud.value = loud;
    u.hush.value = hush;
    u.climb.value += (climb - u.climb.value) * (climb > u.climb.value ? 0.2 : 0.06);
  }
  /** Only those standing between these two lines along the place are drawn (a camera that has gone behind a wall). */
  between(lo: number, hi: number) {
    this.u.cut.value.set(lo, hi);
  }
  thin(part: number) {
    for (const m of this.list) m.count = Math.floor(m.instanceMatrix.count * part);
  }
  get count() {
    return this.list.reduce((t, m) => t + m.count, 0);
  }
}
