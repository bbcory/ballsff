/**
 * City — the sixteen standing figures, each exactly as people.ts says, in the courts' own shapes, with four more heads (bald, a bun, a
 * tail, long hair). All of them are one shape and one draw, colored by its corners and lit by the scene's own lights. For pictures.
 */
import * as THREE from "three";
import { SUN_HEAD, SUNU } from "./sun";
import { crowd, goneBody } from "./ghost";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
// (Straight from the courts' own file, so the app can build the town too; the test pages' "virtual:crowd" is no longer needed for this.)
import { POSES, shape } from "@/components/park/courts/people";
import type { PeopleLight } from "@/components/park/courts/people";
import { asBuilt, farPose, stirOf, wayFor, WAYS, type WayName } from "./stances";
import { capPieces } from "./cap";
import { plainHead } from "./plain-head";
import { headSwap, type Side } from "./head-swap";
import { FIGURES, styleOf, type FigureLook, type FigurePose } from "./people";
import { handShape, settle, waysOn } from "./figure-ways";
import { clothes, shoulderBall } from "./figure-clothes";
import { carried } from "./carried";
import { another, reads } from "./cast";
import { Nums, weld } from "./weld";

/** Where somebody stands: feet, and which way he looks (0 = toward +z). */
export interface Spot {
  look: FigureLook;
  x: number;
  y?: number;
  z: number;
  turn: number;
  /** Another pose than the look's own. */
  pose?: FigurePose;
  /** How he stands, in place of any pose (stances.ts): the full one who takes his place stands the same way. */
  way?: WayName;
  /** Only by day (false) or only after dark (true), and dressed for it, whatever the hour the street is built at. */
  night?: boolean;
  /** One of a scene's (street-scenes.ts): placed by it every picture; never swapped, never in anybody's way. */
  play?: boolean;
  /** Far off and staying there (a crowd on its seats): never made in full, never makes room. */
  still?: boolean;
  /** Not a person but a thing that the scene moves: pieces and their colours. `look` only says "full size". */
  thing?: [THREE.BufferGeometry, string][];
}
/** How somebody at this spot stands. (None: he walks, sits, or hangs on a fence.) */
export const standsAs = (s: Spot): WayName | undefined => s.way ?? wayFor(s.pose ?? s.look.pose, s.x, s.z);
/** Two poses the courts don't have. The legs are straight here; `one` makes the step. */
const STEPS: Record<string, (typeof POSES)[string]> = {
  walk: { drop: 0, knee: [0.4, 1.62, 0.04], foot: [0.42, 0.2, 0], lean: 0.14, right: { elbow: [1.08, 3.72, 0.42], hand: [0.86, 3.2, 1.05], raise: 1 }, left: { elbow: [1.1, 3.72, -0.5], hand: [1.02, 2.86, -0.62], raise: 1 } },
  carry: { drop: 0, knee: [0.4, 1.62, 0.04], foot: [0.42, 0.2, 0], lean: -0.06, right: { elbow: [1.08, 3.66, 0.3], hand: [0.5, 3.42, 1.1], raise: 1 } },
};
// (Both hands on the bar of what he wheels along.)
STEPS["push"] = { drop: 0, knee: [0.4, 1.62, 0.04], foot: [0.42, 0.2, 0], lean: 0.12, right: { elbow: [0.95, 3.6, 0.42], hand: [0.52, 3.5, 1.35], raise: 1 }, left: { elbow: [0.95, 3.6, 0.42], hand: [0.52, 3.5, 1.35], raise: 1 } };
/** Both arms in the air: somebody cheering (street-catch.ts). */
const CHEERING: (typeof STEPS)[string] = { drop: 0, knee: [0.48, 1.62, 0.05], foot: [0.6, 0.2, 0], lean: -0.08, right: { elbow: [1.45, 5.25, 0.15], hand: [1.65, 6.55, 0.3], raise: 0.1 } };
for (const n of ["walk-phone", "walk-pockets"]) STEPS[n] = STEPS["walk"]!;
// (The scenes', street-scenes.ts: a ball held, dribbled and shot, a guard, a clap, a throw, a catch, a press lying down and who counts it.)
{
  type Arm = [number, number, number];
  const arm = (elbow: Arm, hand: Arm) => ({ elbow, hand, raise: 1 });
  const stands = (right: [Arm, Arm], left = right, more: Partial<(typeof STEPS)[string]> = {}) => ({ drop: 0, knee: [0.48, 1.62, 0.05] as Arm, foot: [0.6, 0.2, 0] as Arm, lean: 0.05, right: arm(...right), left: arm(...left), ...more });
  const low = { drop: 0.35, knee: [0.72, 1.45, 0.35] as Arm, foot: [0.95, 0.2, 0.1] as Arm, lean: 0.18 };
  const lies = { knee: [0.6, 1.9, 0.1] as Arm, foot: [0.7, 1.2, -2.3] as Arm, lean: 0 };
  Object.assign(STEPS, {
    "s-ready": stands([[1.15, 3.7, 0.3], [0.8, 3.45, 0.95]]),
    "s-dribble": stands([[1.15, 3.35, 0.55], [0.95, 2.55, 1.1]], [[1.45, 3.6, 0.1], [1.6, 3.3, 0.7]], low),
    "s-up": stands([[0.95, 5.1, 0.55], [0.45, 6.25, 0.75]]),
    "s-guard": stands([[1.75, 3.85, 0.4], [2.45, 4.15, 0.85]], undefined, low),
    "s-clap-open": stands([[1.15, 3.85, 0.55], [0.9, 4.25, 1.1]]),
    "s-clap-shut": stands([[1.0, 3.8, 0.65], [0.08, 4.25, 1.15]]),
    "s-throw-back": stands([[1.45, 4.95, -0.45], [1.1, 5.85, -0.75]], [[1.0, 4.2, 0.7], [0.65, 4.35, 1.45]]),
    "s-throw-out": stands([[0.95, 4.55, 1.0], [0.3, 4.2, 1.8]], [[1.15, 3.6, -0.05], [1.1, 2.9, 0.2]]),
    "s-catch": stands([[1.05, 4.0, 0.7], [0.3, 4.3, 1.5]]),
    "s-lie-down": stands([[1.6, 4.3, 0.15], [0.95, 4.5, 0.75]], undefined, lies),
    // (The press from the chest up, the elbows coming in from the sides as the bar rises.)
    "s-lie-1": stands([[1.45, 4.35, 0.45], [0.95, 4.5, 1.15]], undefined, lies),
    "s-lie-2": stands([[1.3, 4.4, 0.75], [0.95, 4.5, 1.55]], undefined, lies),
    "s-lie-up": stands([[1.15, 4.45, 1.05], [0.95, 4.5, 1.95]], undefined, lies),
    "s-spot": stands([[1.0, 3.75, 0.55], [0.75, 3.95, 1.35]], undefined, { lean: 0.35 }),
    "s-count": stands([[1.15, 4.15, 0.55], [0.75, 5.15, 0.85]], [[1.3, 3.75, -0.1], [0.75, 3.2, 0.05]]),
  });
}
/** How they stand before the shader makes them walk: legs straight, arms down (`live`). */
const EASY: typeof STEPS = {
  walk: { ...STEPS["walk"]!, right: { elbow: [0.98, 3.7, -0.04], hand: [0.88, 2.84, 0.14], raise: 1 }, left: { elbow: [0.98, 3.7, -0.04], hand: [0.88, 2.84, 0.14], raise: 1 } },
  carry: STEPS["carry"]!,
  push: STEPS["push"]!,
  ...Object.fromEntries(Object.entries(STEPS).filter(([n]) => n.startsWith("s-"))),
  // (For those who come, wait and go: a phone in one hand, or both in the pockets, whether they stand or walk.)
  "walk-phone": { ...STEPS["walk"]!, right: { elbow: [0.98, 3.72, 0.12], hand: [0.42, 3.86, 1.0], raise: 1 }, left: { elbow: [0.98, 3.7, -0.04], hand: [0.88, 2.84, 0.14], raise: 1 }, phone: true },
  "walk-pockets": { ...STEPS["walk"]!, right: { elbow: [1.16, 3.72, -0.3], hand: [0.8, 3.12, 0.1], raise: 1 }, left: { elbow: [1.16, 3.72, -0.3], hand: [0.8, 3.12, 0.1], raise: 1 } },
};
/** How far a leg swings either way (the sine of it), and from hip to ankle. */
const [SWING, LEG] = [0.45, 2.63];
/** The people already made (CityFigures.part), the longest unasked first; and the most of them that are kept, in bytes. */
const MADE = new Map<string, { p: Float32Array; n: Float32Array; c: Float32Array; k: Float32Array; limb: Float32Array; index: Uint16Array; side: Uint8Array; bytes: number }>();
const KEPT = 24e6;
let madeBytes = 0;
type Out = { p: Nums; n: Nums; c: Nums; limb: Nums; kind: Nums; side: Side[] };
/** One set of lists for every figure that is made: emptied, never thrown away. */
const SCRATCH: Out = { p: new Nums(), n: new Nums(), c: new Nums(), limb: new Nums(), kind: new Nums(), side: [] };
/** How far somebody gets on one whole stride (left and right), in feet: move them so far for each 1 of `phase` and no foot slides. */
export const strideOf = (l: FigureLook): number => 4 * SWING * LEG * l.size * l.wide;
const DARK = "#17131c";
function one(l: FigureLook, as: FigurePose, night: boolean, m: THREE.Matrix4, out: Out, live = false) {
  const steps = as in STEPS && !live && !as.startsWith("s-");
  const lies = as.startsWith("s-lie");
  const goes = as in STEPS && live;
  // (Who stands has legs that can step as well: he makes room for somebody who comes at him, strollers.ts Aside.)
  const treads = live && !goes && !/^(s-|sit|rail|fence)/.test(as);
  const way = as.startsWith("way-") ? WAYS[as.slice(4) as WayName] : null;
  const pose = way ? (farPose(asBuilt(way, l.age, l.wide)) as (typeof POSES)[string]) : (as as string) === "cheer" ? CHEERING : ((live ? EASY : STEPS)[as] ?? POSES[as]!);
  // (Every third walker has a hand in the pocket, and that arm doesn't swing.)
  const whose = [...l.id].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 997, 7);
  const has = carried(l.id);
  const pocketed = waysOn && goes && as === "walk" && has.pocket;
  const cut = pocketed ? { ...pose, right: POSES["pocket"]!.right } : pose;
  const head = (night && l.night.head) || l.head;
  const known = !["bald", "bun", "tail", "long"].includes(head);
  // (Heads with their own hair on show: ours has a hairline and sideburns, in place of the courts' cap of hair.)
  const cutOf = (h: string) => (h === "big" ? "full" : h === "short" || h === "bun" || h === "tail" || h === "long" ? "short" : undefined);
  const bare = !!l.bare && !night;
  const from = out.p.length;
  const g = shape(cut, (known ? head : "short") as Parameters<typeof shape>[1], true, bare || !!l.shorts);
  const [P, N, K, A] = ["position", "normal", "aPart", "aArm"].map((k) => g.getAttribute(k) as THREE.BufferAttribute) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
  const sh = 4.72 - pose.drop;
  const [hy, hz] = [sh + 1.02, pose.lean + 0.06];
  const second = (night && l.night.second) || l.second;
  const dress = styleOf(l.id);
  const paint = [night ? l.night.shirt : l.shirt, l.skin, l.hair, l.legs, l.shoes, DARK, "#f6efe6", second].map((c) => new THREE.Color(c));
  // A child's head is big for the rest.
  const big = 1 + Math.max(0, 0.9 - l.size) * 0.75;
  const ST = 0.24;
  /** Pieces of the head with a color of their own that are skin. */
  const skinned = new Set<number>(), hairy = new Set<number>();
  const v = new THREE.Vector3();
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  /** Which head what is being made belongs to: both (0), the near one (1), the far one (2). */
  let at_: Side = 0;
  // (Which pattern the triangles being made now have on: the shirt's, on his front and back.)
  let printed = 0;
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, part: number, limb = 0) => {
    if (Math.abs(limb) === 1 && steps) {
      // One leg swings ahead from the hip, the other is behind with its heel coming up.
      const ahead = limb < 0;
      const spin = (cy: number, cz: number, a: number) => {
        const [c, k] = [Math.cos(a), Math.sin(a)];
        [y, z] = [cy + (y - cy) * c + (z - cz) * k, cz - (y - cy) * k + (z - cz) * c];
        [ny, nz] = [ny * c + nz * k, nz * c - ny * k];
      };
      if (y < 1.62) spin(1.62, 0.04, ahead ? -0.06 : -0.62);
      spin(3.05, 0, ahead ? 0.46 : -0.3);
    }

    if (y > sh + 0.45) [x, y, z] = [x * big, sh + 0.45 + (y - sh - 0.45) * big, hz + (z - hz) * big];
    if (steps) y -= ST;
    // (On the bench: on their back, head toward -z, the middle of them 2.6 feet up.)
    if (lies) [y, z, ny, nz] = [2.6 + z, -y, nz, -ny];
    v.set(x, y, z).applyMatrix4(m);
    out.p.push3(v.x, v.y, v.z);
    v.set(nx, ny, nz).applyMatrix3(nm).normalize();
    out.n.push3(v.x, v.y, v.z);
    const c = paint[part]!;
    out.c.push3(c.r, c.g, c.b);
    // (For the finish: 1 skin, 2 hair, 0 everything that is cloth or a thing.)
    out.kind.push(part === 1 || skinned.has(part) ? 1 : part === 2 || hairy.has(part) ? 2 : part === 5 || part === 6 || part > 7 ? 3 : printed / 10);
    out.side.push(at_);
    out.limb.push(goes && !(as === "carry" && Math.abs(limb) === 2) && !(pocketed && limb === 2) && !(as.startsWith("s-") && Math.abs(limb) === 2) ? limb : treads && Math.abs(limb) === 1 ? limb : 0);
  };
  const capped = head === "cap" || head === "back";
  for (let t = 0; t < P.count; t += 3) {
    let part = K.getX(t);
    const xs = [0, 1, 2].map((i) => P.getX(t + i));
    const y = P.getY(t);
    // (The courts' head, its face and ears, and their cap of hair where ours has a hairline: the far one. The neck stays.)
    const old = ((part === 1 || part === 5) && A.getX(t) === 0 && [0, 1, 2].every((i) => P.getY(t + i) > hy - 0.66 && Math.hypot(P.getX(t + i), P.getY(t + i) - hy, P.getZ(t + i) - hz) < 0.78)) || (!!cutOf(head) && part === 2 && A.getX(t) === 0 && y > hy - 0.9);
    at_ = old ? 2 : 0;
    // (Nobody here wears dark glasses: the bar across both eyes stays off. Its short ends are the only narrow ones that far out.)
    if (part === 5 && A.getX(t) === 0 && y > hy - 0.12 && xs.some((x) => Math.abs(x) > 0.42)) continue;
    if (head === "bald" && part === 2) continue;
    if (waysOn && part === 0 && A.getX(t) === 0 && shoulderBall(xs, [0, 1, 2].map((i) => P.getY(t + i)), [0, 1, 2].map((i) => P.getZ(t + i)), sh, pose.lean)) continue;
    // (The strip of a shirt under an open top looks like a tie this near.)
    if (part === 7 && y < sh + 0.3) continue;
    // A straight mouth and brows drawn together: only on whoever isn't in the mood. The others' brows lean the other way, their mouth curves.
    const kind = old && !l.stern && part === 5;
    if (kind && y < hy - 0.2) continue;
    const brow = kind && y > hy + 0.14;
    // (Under a hat they would come through it.)
    if (old && part === 5 && y > hy + 0.14 && ["cap", "back", "sun", "beanie"].includes(head)) continue;
    if (part === 1 && A.getX(t) !== 0 && !bare) {
      // A long sleeve, down to his hand.
      const s = Math.sign(A.getX(t));
      const h = (s > 0 ? pose.right : (pose.left ?? pose.right)).hand;
      const [hx, hh, hd] = [s * h[0], h[1] - pose.drop, h[2] + (h[1] > 4 ? pose.lean * 0.5 : 0)];
      const mid = [0, 1, 2].reduce((d, i) => d + Math.hypot(P.getX(t + i) - hx, P.getY(t + i) - hh, P.getZ(t + i) - hd) / 3, 0);
      if (mid > 0.3) part = 0;
    }
    if (part === 1 && A.getX(t) === 0 && !l.shorts && y < sh) part = 3;
    // (The courts' cap was cut for a smaller head: ours is made below.)
    if (part === 7 && capped && y > hy - 0.3) continue;
    // Which leg (1) or arm (2) this is, - = the one on the side of -x.
    const side = xs[0]! + xs[1]! + xs[2]! < 0 ? -1 : 1;
    const limb = A.getX(t) !== 0 ? 2 * Math.sign(A.getX(t)) : y < 3.6 && part !== 0 ? side : 0;
    // (The pattern goes on into the sleeves.)
    printed = part === 0 && (waysOn || A.getX(t) === 0) && y > 3.05 - pose.drop && y < sh + 0.35 ? dress.paint : 0;
    for (let i = 0; i < 3; i++) {
      const j = brow ? t + 2 - i : t + i;
      put(P.getX(j), brow ? 2 * (hy + 0.25) - P.getY(j) : P.getY(j), P.getZ(j), N.getX(j), brow ? -N.getY(j) : N.getY(j), N.getZ(j), part, limb);
    }
  }
  g.dispose();
  printed = 0;
  const add = (b0: THREE.BufferGeometry, part = 2, limb = 0) => {
    const b = b0.index ? b0.toNonIndexed() : b0;
    const [p, n] = [b.getAttribute("position"), b.getAttribute("normal")];
    for (let i = 0; i < p.count; i++) put(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), part, limb);
  };
  const ball = (r: number, x: number, y: number, z: number, s: [number, number, number] = [1, 1, 1]) => add(new THREE.SphereGeometry(r, 6, 4).scale(...s).translate(x, y, z));
  // (The sixteen each have their own face; anybody else one of theirs, by their name.)
  const known_ = FIGURES.findIndex((f) => f.id === l.id);
  const who = known_ >= 0 ? known_ : [...l.id].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 997, 7);
  at_ = 1;
  for (const piece of plainHead({ skin: paint[1]!, hair: paint[2]!, age: l.age, stern: !!l.stern, hat: ["cap", "back", "sun", "beanie"].includes(head), cut: cutOf(head), n: who })) {
    const i = paint.push(piece.c) - 1;
    if (piece.skin) skinned.add(i);
    if (piece.hair) hairy.add(i);
    add(piece.g.translate(0, hy, hz), i);
  }
  at_ = 0;
  if (waysOn)
    for (const piece of clothes(cut, whose, bare, !!l.shorts, as === "walk" ? has : null)) {
      const i = piece.c === "top" ? 0 : piece.c === "legs" ? 3 : paint.push(piece.c) - 1;
      printed = piece.c === "top" ? dress.paint : 0;
      add(piece.g, i, piece.limb);
    }
  printed = 0;
  at_ = 2;
  // A glint in each eye; no whites of the eyes, no white mouths.
  for (const s of [-1, 1]) add(new THREE.CircleGeometry(0.03, 8).translate(s * 0.23 + 0.025, hy + 0.065, hz + 0.6), 6);
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.13, 4, 3).scale(0.55, 1, 0.75).translate(s * 0.62, hy - 0.02, hz - 0.04), 1);
  if (!l.stern) add(new THREE.TorusGeometry(0.15, 0.024, 3, 7, Math.PI * 0.8).rotateZ(Math.PI * 1.1).rotateX(0.2).translate(0, hy - 0.2, hz + 0.56), 5);
  at_ = 0;
  // Fingers and a thumb on each hand (what a plain figure lacks from across a pavement).
  for (const s of [-1, 1]) {
    const arm = s > 0 ? cut.right : (cut.left ?? cut.right);
    const at = (q: readonly number[]) => new THREE.Vector3(s * q[0]!, q[1]! - pose.drop, q[2]! + (q[1]! > 4 ? pose.lean * 0.5 : 0));
    const hand = at(arm.hand), on = hand.clone().sub(at(arm.elbow)).normalize();
    const out_ = new THREE.Vector3(0, 0, 1).addScaledVector(on, -on.z).normalize();
    if (waysOn) {
      for (const b of handShape(hand, on, out_)) add(b, 1, 2 * s);
      continue;
    }
    const finger = (from: THREE.Vector3, to: THREE.Vector3, r: number) => {
      const d = to.clone().sub(from);
      add(new THREE.CylinderGeometry(r * 0.75, r, d.length() + r, 3, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2), 1, 2 * s);
    };
    for (const k of [-1, 0, 1]) {
      const from = hand.clone().addScaledVector(out_, k * 0.085).addScaledVector(on, 0.16);
      finger(from, from.clone().addScaledVector(on, 0.17 - Math.abs(k) * 0.03).addScaledVector(out_, k * 0.02), 0.042);
    }
    const root = hand.clone().addScaledVector(out_, 0.13);
    finger(root, root.clone().addScaledVector(out_, 0.09).addScaledVector(on, 0.14), 0.05);
  }
  // Hems: a clean edge where cloth ends on skin, and round the waist.
  const hem = (a: THREE.Vector3, b: THREE.Vector3, at: number, r: number, long: number, part: number, limb: number) => {
    const d = b.clone().sub(a);
    add(new THREE.CylinderGeometry(r, r, long, 6, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(a.x + d.x * at, a.y + d.y * at, a.z + d.z * at), part, limb);
  };
  const hip = 3.05 - pose.drop;
  add(new THREE.CylinderGeometry(0.72, 0.74, 0.34, 8, 1, true).scale(1.12, 1, 0.8).translate(0, hip + 0.08, 0), 0);
  for (const s of [-1, 1]) {
    if (l.shorts) hem(new THREE.Vector3(s * 0.36, hip, 0), new THREE.Vector3(s * pose.knee[0], pose.knee[1] - pose.drop, pose.knee[2]), 1.08, 0.37, 0.42, 3, s);
    if (!bare) continue;
    const e = (s > 0 ? pose.right : (pose.left ?? pose.right)).elbow;
    const vest = head === "big" || head === "back";
    hem(new THREE.Vector3(s * 0.94, sh, pose.lean * 0.82), new THREE.Vector3(s * e[0], e[1] - pose.drop, e[2] + (e[1] > 4 ? pose.lean * 0.5 : 0)), vest ? 0.28 : 0.92, vest ? 0.385 : 0.33, vest ? 0.3 : 0.4, 0, 2 * s);
  }
  // A bag at the hip, its strap across him: the same ones have one when they come near.
  if (dress.bag && !(as in STEPS && as !== "walk")) {
    add(new THREE.BoxGeometry(0.22, 0.6, 0.62).translate(0.88, hip + 0.25, 0.05), 7);
    add(new THREE.BoxGeometry(0.1, 2.1, 0.08).rotateZ(0.62).translate(0.15, hip + 1.05, 0.56 + pose.lean * 0.5), 7);
  }
  if (capped) for (const piece of capPieces()) add(piece.g.translate(0, hy, hz), piece.dark ? paint.push(new THREE.Color(second).multiplyScalar(0.55)) - 1 : 7);
  if (as === "carry") add(new THREE.BoxGeometry(1.0, 0.85, 0.7).translate(0, 3.72, 1.22), 7);
  // (The crown of the courts' sun hat is lower than a head.)
  if (head === "sun") add(new THREE.SphereGeometry(0.7, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1, 1.08, 1).translate(0, hy + 0.1, hz - 0.02), 7);
  if (head === "bun") (ball(0.3, 0, hy + 0.66, hz - 0.42), ((at_ = 1), ball(0.5, 0, hy + 0.02, hz - 0.26), (at_ = 2), ball(0.64, 0, hy + 0.05, hz - 0.12, [1, 1, 0.98]), (at_ = 0)));
  else if (head === "tail") {
    (at_ = 1), ball(0.5, 0, hy + 0.02, hz - 0.26);
    (at_ = 2), ball(0.64, 0, hy + 0.05, hz - 0.12);
    at_ = 0;
    ball(0.2, 0, hy + 0.32, hz - 0.74);
    ball(0.24, 0, hy - 0.08, hz - 0.9, [0.9, 1.7, 0.8]);
    ball(0.15, 0, hy - 0.5, hz - 0.88, [0.9, 1.7, 0.8]);
  } else if (head === "long") {
    (at_ = 1), ball(0.55, 0, hy, hz - 0.26);
    (at_ = 2), ball(0.66, 0, hy + 0.04, hz - 0.12);
    at_ = 0;
    ball(0.6, 0, hy - 0.45, hz - 0.3, [1.08, 1.35, 0.62]);
    for (const s of [-1, 1]) ball(0.22, s * 0.56, hy - 0.38, hz + 0.02, [0.8, 2.3, 1.1]);
  } else if (head === "bald" && l.age > 60) for (const s of [-1, 1]) ball(0.3, s * 0.42, hy - 0.02, hz - 0.3, [0.75, 0.8, 1]);
  if (waysOn && !lies) settle(out, from, m, way ? asBuilt(way, l.age, l.wide) : null, head, sh, pose.lean + 0.06);
}
/** The courts' cloth (courts/people.ts), for figures colored by their corners. */
/** Seconds, for those who stand: told by whichever of them is drawn first in a picture. */
const STANDT = { value: 0 };
/** Room for so many in one shader, a whole number of sixteens: each other number was another shader, and Safari builds one in a third of a second. */
export const roomFor = (n: number): number => 16 * Math.max(1, Math.ceil(n / 16));
/** (The shader reads every place it has room for: the empty ones are nobody, of no width.) */
export function fill<T>(list: T[], n: number, empty: () => T): T[] {
  while (list.length < n) list.push(empty());
  return list;
}
const lit = (l: PeopleLight, whole: number[], live?: { at: THREE.Vector4[]; body: THREE.Vector4[]; look: number[]; stir: THREE.Vector2[] }) => new THREE.ShaderMaterial({
  vertexColors: true,
  defines: { ...(live ? { WALK: "" } : {}), MANY: roomFor(whole.length) },
  uniforms: {
    ...(live ? { at: { value: fill(live.at, roomFor(whole.length), () => new THREE.Vector4()) }, body: { value: fill(live.body, roomFor(whole.length), () => new THREE.Vector4()) }, look: { value: fill(live.look, roomFor(whole.length), () => 0) }, stir: { value: fill(live.stir, roomFor(whole.length), () => new THREE.Vector2()) }, uStand: STANDT } : {}),
    whole: { value: fill(whole, roomFor(whole.length), () => 1) },
    ...SUNU,
    key: { value: l.key }, keyC: { value: l.keyC }, reach: { value: l.reach }, shade: { value: l.shade }, rim: { value: l.rim }, haze: { value: l.haze }, thick: { value: l.thick },
    fade: { value: new THREE.Vector2(...(l.fade ?? [13, 40])) }, mid: { value: new THREE.Vector3(...(l.mid ?? [0, 47, 60])) },
  },
  vertexShader: `
  uniform vec4 key; uniform float reach;
  varying vec3 vC; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying float vK;
  attribute float aKind; varying float vKind; varying vec3 vR; varying float vGo;
  // Which of them a corner is of; and how much of them is there (ghost.ts): one number for all of somebody.
  attribute vec2 aWho; uniform float whole[MANY];
  #ifdef WALK
  // at: x, z, turn, phase. body: width, height, the ground under them, how much of the step (0 stands).
  uniform vec4 at[MANY]; uniform vec4 body[MANY];
  // How far his head is turned.
  uniform float look[MANY];
  // Somebody who stands: how much they stir, and how quickly (stances.ts STIR).
  uniform vec2 stir[MANY]; uniform float uStand;
  void bend(inout vec3 p, inout vec3 n, float cy, float cz, float a) {
    float c = cos(a), k = sin(a);
    p.yz = vec2(cy + (p.y - cy) * c + (p.z - cz) * k, cz - (p.y - cy) * k + (p.z - cz) * c);
    n.yz = vec2(n.y * c + n.z * k, n.z * c - n.y * k);
  }
  void round_(inout vec3 p, inout vec3 n, float cz, float a) {
    float c = cos(a), k = sin(a);
    p.xz = vec2(p.x * c + (p.z - cz) * k, cz - p.x * k + (p.z - cz) * c);
    n.xz = vec2(n.x * c + n.z * k, n.z * c - n.x * k);
  }
  void walk(inout vec3 p, inout vec3 n) {
    int i = int(aWho.x + 0.5);
    vec4 me = at[i], be = body[i];
    float k = be.w;
    round_(p, n, 0.1, look[i] * smoothstep(4.92, 5.16, position.y) * step(abs(aWho.y), 0.5));
    if (k > 0.0) {
      float limb = aWho.y, t = fract(me.w + (limb > 0.0 ? 0.5 : 0.0));
      if (abs(limb) > 1.5) {
        // (An arm swings from the shoulder a little after the leg, and its elbow gives as it comes forward.)
        float sw = cos(6.28318 * (t - 0.04));
        bend(p, n, 3.74, -0.04, k * (0.16 + 0.34 * max(0.0, -sw)) * smoothstep(3.92, 3.6, position.y));
        bend(p, n, 4.72, 0.1, -0.5 * k * sw);
      }
      else if (abs(limb) > 0.5) {
        // On the ground the ankle goes straight back at an even pace; in the air the leg swings through with its knee bent.
        float u = clamp(t * 2.0 - 1.0, 0.0, 1.0), up = sin(3.14159 * pow(u, 0.9));
        float a = asin(${SWING.toFixed(3)} * k * (t < 0.5 ? 1.0 - 4.0 * t : - cos(3.14159 * u))), knee = k * 0.82 * up;
        bend(p, n, 0.42, 0.0, - (a - knee) * 0.85 * (1.0 - 0.7 * up) * smoothstep(0.66, 0.36, position.y));
        bend(p, n, 1.62, 0.04, - knee * smoothstep(1.80, 1.44, position.y));
        bend(p, n, 3.05, 0.0, a);
      }
      // Never higher than the leg that stands lets them be.
      p.y -= ${LEG.toFixed(3)} * (1.0 - cos(asin(${SWING.toFixed(3)} * k * (1.0 - 4.0 * mod(me.w, 0.5)))));
    }
    else {
      // (Never quite still: the arms give a little from the shoulder, the weight goes over from one leg to the other, a glance now and then. All from one clock, each in a time of their own.)
      vec2 st = stir[i];
      float tt = uStand * st.y + float(i) * 2.37 + me.x * 0.7 + me.y * 0.3, limb = aWho.y;
      if (abs(limb) > 1.5) bend(p, n, 4.72, 0.05, st.x * (0.055 * sin(tt * 1.7 + limb) + 0.03 * sin(tt * 3.1)));
      p.x += st.x * 0.16 * smoothstep(0.3, 3.2, position.y) * sin(tt * 0.62 + 0.35 * sin(tt * 0.31));
      // (Who dances: hips to the beat, down on it, arms along.)
      float beat = max(0.0, st.y - 3.2) * 5.0;
      p.x += beat * 0.3 * sin(tt * 1.75) * smoothstep(0.3, 2.9, position.y) * (1.0 - 0.7 * smoothstep(3.4, 5.4, position.y));
      if (abs(limb) > 1.5) bend(p, n, 4.72, 0.05, beat * 0.3 * sin(tt * 1.75 + (limb > 0.0 ? 0.0 : 3.14159)));
      p.y -= beat * 0.17 * abs(cos(tt * 1.75)) * smoothstep(0.4, 2.6, position.y);
      round_(p, n, 0.1, 0.32 * min(1.0, st.x) * sin(floor(tt * 0.21) * 2.4) * smoothstep(0.0, 0.25, fract(tt * 0.21)) * smoothstep(1.0, 0.75, fract(tt * 0.21)) * smoothstep(4.92, 5.16, position.y) * step(abs(aWho.y), 0.5));
    }
    // His shoulders go against his hips.
    round_(p, n, 0.0, 0.11 * k * cos(6.28318 * me.w) * smoothstep(3.2, 4.4, position.y) * (1.0 - smoothstep(4.9, 5.2, position.y)));
    p *= be.xyx;
    n = normalize(n / be.xyx);
    float c = cos(me.z), s = sin(me.z);
    p = vec3(me.x + p.x * c + p.z * s, be.z + p.y, me.y - p.x * s + p.z * c);
    n = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  }
  #endif
  void main() {
    vec3 p = position, nn = normal;
    vKind = aKind; vR = position;
    vGo = whole[int(aWho.x + 0.5)];
    #ifdef WALK
    walk(p, nn);
    #endif
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * nn);
    vec3 to = key.xyz - w.xyz * key.w;
    vL = normalize(to);
    vK = key.w > 0.5 ? 1.0 / (1.0 + dot(to, to) / (reach * reach)) : 1.0;
    vC = color;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`,
  fragmentShader: `
  varying float vGo;
  ${SUN_HEAD}
  uniform vec2 fade; uniform vec3 mid; uniform vec3 keyC; uniform vec3 shade; uniform vec3 rim; uniform vec3 haze; uniform float thick;
  varying vec3 vC; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying float vK; varying float vKind; varying vec3 vR;
  float hash_(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float noise_(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash_(i), hash_(i + vec3(1,0,0)), f.x), mix(hash_(i + vec3(0,1,0)), hash_(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash_(i + vec3(0,0,1)), hash_(i + vec3(1,0,1)), f.x), mix(hash_(i + vec3(0,1,1)), hash_(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  void main() {
    float near = distance(cameraPosition, vW);
    ${goneBody("vGo")}
    vec3 n = vN;
  float nL = dot(n, n);
  n = nL > 1e-16 ? n * inversesqrt(nL) : vec3(0.0, 1.0, 0.0);
    vec3 v = normalize(cameraPosition - vW);
    // What the shirt has on (people.ts styleOf), on the man at rest so it stays on him as he walks.
    float pat = vKind < 0.5 ? floor(vKind * 10.0 + 0.5) : 0.0;
    float mark = pat == 1.0 ? step(0.5, fract(vR.y * 2.6)) : pat == 2.0 ? step(vR.x, 0.0) : pat == 3.0 ? mod(floor(vR.x * 3.0) + floor(vR.y * 3.0), 2.0) : pat == 4.0 ? step(4.15, vR.y) : pat == 5.0 ? step(0.14, abs(vR.x)) * step(abs(vR.x), 0.8) : 0.0;
    vec3 base = mix(vC, pat == 5.0 ? vec3(0.02, 0.035, 0.08) : vec3(0.82, 0.74, 0.55), mark * 0.85);
    vec3 c = base * (shade + keyC * smoothstep(-0.4, 0.7, dot(n, vL)) * vK);
    // The finish the full people have, in its cheap form: creases and grain in cloth, warmth in skin, strands in hair, and two edges,
    // warm on the lit side and cool on the other. (The fine grain fades before it can shimmer.)
    float cloth = 1.0 - step(0.5, vKind), skin = step(0.5, vKind) * step(vKind, 1.5), hair = step(1.5, vKind) * step(vKind, 2.5);
    float fine = 1.0 - smoothstep(0.5, 1.2, length(fwidth(vR)) * 14.0);
    float fold = noise_(vR * vec3(3.2, 8.0, 3.2)) - 0.5;
    c *= 1.0 + cloth * (0.34 * fold + 0.22 * fine * (noise_(vR * 14.0) - 0.5));
    c *= 1.0 + hair * fine * 0.7 * (noise_(vR * vec3(16.0, 5.0, 16.0)) - 0.5);
    c += skin * vC * vec3(0.10, 0.02, 0.0) * (1.0 - smoothstep(-0.2, 0.8, dot(n, vL)));
    // (Not on what faces the sky: a brim seen edge-on would light up like a lamp.)
    float flat_ = 1.0 - 0.85 * smoothstep(0.55, 0.9, n.y);
    float edge = pow(max(0.0, 1.0 - abs(dot(n, v))), 2.4) * smoothstep(-0.3, 0.5, n.y) * flat_;
    float sunny = smoothstep(-0.5, 0.6, dot(n, vL));
    c += rim * edge * 0.6 + (vC * 0.7 + 0.03) * edge * mix(vec3(0.35, 0.5, 0.85), vec3(1.2, 0.85, 0.5), sunny) * (1.0 - step(2.5, vKind));
    // (In a house's shadow. Looked up a step toward the sun, clear of the stand-in that casts for them.)
    c *= mix(vec3(1.0), SUN_SHADE, sunShade(vW, vW + sunWay * 1.4));
    c = mix(c, haze, 1.0 - exp(-max(length(vW.xz - mid.xy) - mid.z, 0.0) * thick));
    c *= 0.35 + 0.65 * smoothstep(fade.x, fade.y, near);
    gl_FragColor = vec4(max(c, vec3(0.0)), vGo);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
/**
 * All of them, one draw. The same shape as the courts' `People`, so it drops into its place. With a `light` they are painted as the courts
 * paint theirs (one lamp or the sun: one group for each lamp); with null the scene's own lights do it. (The page's vite needs crowd-plugin.ts.)
 *
 * `live` (needs a light): whoever has the pose "walk" or "carry" can walk, by numbers only, still one draw. They stand until told otherwise:
 *   figures.walker(i, x, z, turn, phase)   every picture. i = the place in `list`. phase = how far they have come / strideOf(look), any number
 *   from 0 up; -1 = stands. how = 0 to 1 at the end: how big the step is, to start and stop in about 0.3 s. The height stays what the Spot said.
 */
/** The same shape in less room: which way a corner faces, whose it is and of which limb need no whole numbers of 32 bits each. */
function slim(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const [n, who] = [g.getAttribute("normal"), g.getAttribute("aWho")];
  if (!(n?.array instanceof Float32Array) || !(who?.array instanceof Float32Array)) return g;
  const [a, b] = [new Int16Array(n.count * 4), new Int16Array(who.array)];
  for (let i = 0; i < n.count; i++) (a[i * 4] = Math.round(n.getX(i) * 32767)), (a[i * 4 + 1] = Math.round(n.getY(i) * 32767)), (a[i * 4 + 2] = Math.round(n.getZ(i) * 32767));
  g.setAttribute("normal", new THREE.BufferAttribute(a, 4, true));
  g.setAttribute("aWho", new THREE.BufferAttribute(b, 2));
  return g;
}
export class CityFigures {
  readonly group = new THREE.Group();
  readonly at: THREE.Vector4[] = [];
  readonly body: THREE.Vector4[] = [];
  /** How much of each is there: ghost.ts. */
  readonly whole: number[] = [];
  /** ghost.ts says whether one of them is going or coming: only then is their draw blended. */
  fading?: (some: boolean) => void;
  private look: number[] = [];
  private stir: THREE.Vector2[] = [];
  private looks: FigureLook[] = [];
  constructor(list: readonly Spot[], light: PeopleLight | null, keep: <T extends { dispose(): void }>(o: T) => T, night: boolean, live = false, made?: THREE.BufferGeometry) {
    const moves = live && !!light;
    for (const s of list) {
      const [h, w] = [s.look.size, s.look.size * s.look.wide];
      this.at.push(new THREE.Vector4(s.x, s.z, s.turn, 0));
      this.body.push(new THREE.Vector4(w, h, s.y ?? 0, 0));
      this.look.push(0);
      this.stir.push(new THREE.Vector2(...(s.thing || (s.play && s.pose?.startsWith("s-")) ? ([0, 0] as const) : stirOf(standsAs(s), s.look.age, (s.pose ?? s.look.pose).startsWith("sit")))));
      this.whole.push(1);
      this.looks.push(s.look);
    }
    const g = keep(slim(made ?? CityFigures.shape(list, night, moves)));
    const mesh = new THREE.Mesh(g, keep(light ? lit(light, this.whole, moves ? { at: this.at, body: this.body, look: this.look, stir: this.stir } : undefined) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })));
    // (One who goes from before the lens goes as glass does: then all of them are drawn blended, first of that turn. The rest of the time they are solid, since a
    // phone's chip cannot skip what is hidden behind paint that blends.)
    if (light) Object.assign(mesh, { renderOrder: -1 }), Object.assign(mesh.material, { forceSinglePass: true }), (this.fading = (some) => void ((mesh.material as THREE.Material).transparent = some));
    const swap = headSwap(mesh, this.at, this.body);
    mesh.onBeforeRender = (_r, _s, camera) => {
      if (moves) STANDT.value = (performance.now() / 1000) % 3600;
      swap(camera, moves);
    };
    mesh.castShadow = mesh.receiveShadow = !moves;
    // (They are wherever the numbers put them.)
    mesh.frustumCulled = !moves;
    this.group.add(mesh);
    if (light) crowd(this);
  }
  /** The same, made one figure at a time with a `rest` between: for a street that is built while another is walked in. */
  static async of(list: readonly Spot[], light: PeopleLight | null, keep: <T extends { dispose(): void }>(o: T) => T, night: boolean, live: boolean, rest: () => Promise<void> | void) {
    if (!live || !light || !list.length) return new CityFigures(list, light, keep, night, live);
    const parts: THREE.BufferGeometry[] = [];
    for (const [i, s] of list.entries()) (await rest(), parts.push(CityFigures.part(s, night, i)));
    await rest();
    const all = mergeGeometries(parts);
    all.userData["heads"] = parts.flatMap((g) => g.userData["heads"] as number[]);
    for (const g of parts) g.dispose();
    await rest();
    return new CityFigures(list, light, keep, night, live, all);
  }
  /**
   * One who can walk, as number `i`: shape([s], night, true, i), made once and kept for the next time his street is built. The same somebody
   * (all there is to him, his pose and the hour) has the same corners wherever he stands. The answer is only for putting together (of):
   * its lists are the kept ones.
   */
  private static part(s: Spot, night: boolean, i: number): THREE.BufferGeometry {
    if (s.thing) return CityFigures.shape([s], night, true, i);
    const key = JSON.stringify([s.look, standsAs(s) ?? "", s.pose ?? "", s.night ?? night, waysOn]);
    let had = MADE.get(key);
    if (had) MADE.delete(key);
    else {
      const g = CityFigures.shape([s], night, true, 0);
      const of = (n: string) => g.getAttribute(n).array as Float32Array, who = of("aWho");
      had = { p: of("position"), n: of("normal"), c: of("color"), k: of("aKind"), limb: who.filter((_, j) => j % 2 === 1), index: g.index!.array as Uint16Array, side: Uint8Array.from(g.userData["heads"] as number[]), bytes: 0 };
      had.bytes = [had.p, had.n, had.c, had.k, had.limb, had.index, had.side].reduce((t, a) => t + a.byteLength, 0);
      madeBytes += had.bytes;
    }
    // (Last asked for, last let go.)
    MADE.set(key, had);
    for (const [old, v] of MADE) {
      if (madeBytes <= KEPT) break;
      MADE.delete(old);
      madeBytes -= v.bytes;
    }
    const g = new THREE.BufferGeometry(), who = new Float32Array(had.limb.length * 2);
    for (let j = 0; j < had.limb.length; j++) (who[j * 2] = i), (who[j * 2 + 1] = had.limb[j]!);
    for (const [name, a, size] of [["position", had.p, 3], ["normal", had.n, 3], ["color", had.c, 3], ["aKind", had.k, 1], ["aWho", who, 2]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, size));
    g.setIndex(new THREE.BufferAttribute(had.index, 1));
    g.userData["heads"] = Array.from(had.side, (side) => i * 4 + side);
    return g;
  }
  /** What they are made of, in one. `from`: the number of the first. */
  private static shape(list: readonly Spot[], night: boolean, moves: boolean, from = 0): THREE.BufferGeometry {
    const out = SCRATCH;
    out.p.length = out.n.length = out.c.length = out.limb.length = out.kind.length = out.side.length = 0;
    const who: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    list.forEach((s, i) => {
      const [h, w] = [s.look.size, s.look.size * s.look.wide];
      const m = moves ? new THREE.Matrix4() : new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y ?? 0, s.z), new THREE.Quaternion().setFromAxisAngle(up, s.turn), new THREE.Vector3(w, h, w));
      if (s.thing) {
        for (const [b0, colour] of s.thing) {
          const b = (b0.index ? b0.toNonIndexed() : b0.clone()).applyMatrix4(m), c = new THREE.Color(colour);
          const [p, n] = [b.getAttribute("position"), b.getAttribute("normal")];
          for (let k = 0; k < p.count; k++) {
            out.p.push3(p.getX(k), p.getY(k), p.getZ(k)), out.n.push3(n.getX(k), n.getY(k), n.getZ(k)), out.c.push3(c.r, c.g, c.b);
            out.kind.push(3), out.limb.push(0), out.side.push(0 as Side);
          }
          b.dispose();
        }
      } else one(s.look, (standsAs(s) ? `way-${standsAs(s)}` : s.pose ?? s.look.pose) as FigurePose, s.night ?? night, m, out, moves);
      while (who.length < out.p.length / 3) who.push(from + i);
    });
    const count = out.p.length / 3, whose = new Float32Array(count * 2);
    for (let k = 0; k < count; k++) (whose[k * 2] = who[k]!), (whose[k * 2 + 1] = out.limb.a[k]!);
    const parts = [["position", out.p.floats(), 3], ["normal", out.n.floats(), 3], ["color", out.c.floats(), 3], ["aKind", out.kind.floats(), 1], ["aWho", whose, 2]] as const;
    // Moving, every corner costs: triangles that meet share theirs, so a step is worked out once for each and not up to six times.
    // (Also for those who stand still: a third of the room.)
    const g = weld(parts, count, 1e-3);
    // (Corner by corner, in the order they are drawn: whose, and of which head.)
    g.userData["heads"] = out.side.map((s, k) => who[k]! * 4 + s);
    if (!g.index) g.setIndex([...Array(out.side.length).keys()]);
    return g;
  }
  walker(i: number, x: number, z: number, turn: number, phase: number, how = 1) {
    this.at[i]?.set(x, z, turn, Math.max(0, phase));
    const b = this.body[i];
    if (b) b.w = phase < 0 ? 0 : how;
  }
  /** How far his head is turned (radians, + to his left). */
  glance(i: number, yaw: number) {
    if (i < this.look.length) this.look[i] = yaw;
  }
  /** Here, or not at all (nothing of him is drawn). */
  here(i: number, on: boolean) {
    const [b, l] = [this.body[i], this.looks[i]];
    if (b && l) (b.x = on ? l.size * l.wide : 0), (b.y = on ? l.size : 0);
  }
  /** How high he stands (feet): on a pavement or beside it. */
  lift(i: number, y: number) {
    const b = this.body[i];
    if (b) b.z = y;
  }
  /** Where he is now (the walking shape only), and putting him out of the picture while somebody in full stands there (near-far.ts). */
  /** How far the head is turned just now (glance). */
  gaze(i: number): number {
    return this.look[i] ?? 0;
  }
  where(i: number): { x: number; y: number; z: number; turn: number } {
    const [a, b] = [this.at[i]!, this.body[i]!];
    return { x: a.x, y: b.z, z: a.y, turn: a.z };
  }
  private width: number[] = [];
  hide(i: number, on: boolean) {
    const b = this.body[i];
    if (!b) return;
    this.width[i] ??= b.x;
    b.x = on ? 0 : this.width[i]!;
  }
  tick(_t: number, _loud: number, _hush: number) {}
}

/** A painted bystander (no face) as one of the plain ones, in the same clothes, spot and size. `n`: which of them, so no two neighbours match. */
export function facedSpot(p: { x: number; y: number; z: number; turn: number; shirt: THREE.Color; legs: THREE.Color; pose: number; size: number }, n: number): Spot {
  // (A grown one, and nobody's double: cast.ts.)
  const grown = FIGURES.filter((f) => f.age > 12), l = another(grown[(n * 5 + 3) % grown.length]!, 700 + n), painted = `#${p.shirt.getHexString()}`, shirt = reads(painted, l.skin) ? painted : l.shirt, legs = `#${p.legs.getHexString()}`;
  const pose = (p.pose === 1 ? "sitB" : p.pose === 2 || p.y > 3 ? "rail" : (["pocket", "fold", "film"] as const)[n % 3]!) as FigurePose;
  return { look: { ...l, shirt, legs, size: p.size, night: { ...l.night, shirt } }, x: p.x, y: p.y, z: p.z, turn: p.turn, pose };
}
