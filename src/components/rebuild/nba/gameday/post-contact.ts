import * as THREE from "three";
import { BONES } from "@/components/rebuild/athlete/athlete-data";

/**
 * Two big men leaning on each other: where the second one is DRAWN, so that back meets chest and neither goes into the other. Only the
 * drawing: the game keeps its own places. The man with the ball is never moved (his shot and the rim still meet). Feet, on the floor.
 */

/** Middle to middle, back against chest, in feet: the post poses (pack nba-post) are drawn for 0.34 of their height. */
export const POST_GAP = 2.3;
/** Further apart than this in the game and they are not leaning on each other: nobody is pulled across the floor for it. */
export const POST_REACH = 4;

export interface Body {
  x: number;
  z: number;
}

/**
 * How far to draw `other` from where the game has him, so that he is `gap` from `held` on the line between them. `behind` is the way to go
 * if the two are in one spot (from the rim toward him, say). Null: too far apart to be touching.
 */
export function leanOn(held: Body, other: Body, behind: Body, gap = POST_GAP): Body | null {
  let dx = other.x - held.x;
  let dz = other.z - held.z;
  let d = Math.hypot(dx, dz);
  if (d > POST_REACH) return null;
  if (d < 0.2) {
    dx = behind.x;
    dz = behind.z;
    d = Math.hypot(dx, dz) || 1;
    return { x: held.x + (dx / d) * gap - other.x, z: held.z + (dz / d) * gap - other.z };
  }
  return { x: held.x + (dx / d) * gap - other.x, z: held.z + (dz / d) * gap - other.z };
}

// ── no arm through the other man ──
/** A posed man: his bones in the world, and his height. */
export interface Posed {
  bones: THREE.Object3D[];
  H: number;
}
type Cap = readonly [from: number, to: number, radius: number];
const cap = (from: (typeof BONES)[number], to: (typeof BONES)[number], radius: number): Cap => [BONES.indexOf(from), BONES.indexOf(to), radius];
/** Left, right: upper arm, forearm, hand. Radii in heights. */
const ARMS: readonly (readonly Cap[])[] = [
  [cap("armp", "forep", 0.036), cap("forep", "handp", 0.028), cap("handp", "fingp", 0.022)],
  [cap("armn", "foren", 0.036), cap("foren", "handn", 0.028), cap("handn", "fingn", 0.022)],
];
const SOLID: readonly Cap[] = [cap("hips", "chest", 0.075), cap("chest", "neck", 0.075), cap("head", "head", 0.06), ...ARMS[0]!, ...ARMS[1]!, cap("thighp", "shinp", 0.05), cap("thighn", "shinn", 0.05)];
/** Feet: how far in still reads as a touch. */
export const TOUCH = 0.08;

const P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const N = new THREE.Vector3();
const MINE = new THREE.Vector3();
const R = new THREE.Vector3();
const Q = new THREE.Quaternion();
const PQ = new THREE.Quaternion();

/** The deepest one arm of `me` is in `other`: how far (feet), where on the arm, and the way out. */
function deepest(me: Posed, arm: 0 | 1, other: Posed, out: THREE.Vector3, way: THREE.Vector3): number {
  let worst = 0;
  ARMS[arm]!.forEach(([f1, t1, r1], part) => {
    me.bones[f1]!.getWorldPosition(P[0]);
    me.bones[t1]!.getWorldPosition(P[1]);
    for (const [f2, t2, r2] of SOLID) {
      other.bones[f2]!.getWorldPosition(P[2]);
      other.bones[t2]!.getWorldPosition(P[3]);
      for (let i = 0; i <= 8; i++)
        for (let j = 0; j <= 8; j++) {
          A.lerpVectors(P[0], P[1], i / 8);
          B.lerpVectors(P[2], P[3], j / 8);
          const d = A.distanceTo(B);
          const depth = r1 * me.H + r2 * other.H - d;
          if (depth > worst && d > 1e-4) {
            worst = depth;
            at = part;
            out.copy(A);
            way.copy(A).sub(B).divideScalar(d);
          }
        }
    }
  });
  return worst;
}
/** Where on the arm the last deepest was: 0 upper arm, 1 forearm, 2 hand. */
let at = 0;

/** How far in (feet) the arm is. */
export const armIn = (me: Posed, arm: 0 | 1, other: Posed) => deepest(me, arm, other, MINE, N);

/**
 * Swings an arm from the shoulder (or the elbow) until it rests on the other man and not in him. Call after both are posed (after finish), every frame:
 * it adds nothing up. Only the arm moves, so feet and the trunk stay the clip's. Leave the hand with the ball out of it.
 */
export function clearArm(me: Posed, arm: 0 | 1, other: Posed) {
  const [upper, fore] = [me.bones[ARMS[arm]![0]![0]]!, me.bones[ARMS[arm]![1]![0]]!];
  for (let go = 0; go < 12; go++) {
    const depth = deepest(me, arm, other, MINE, N);
    if (depth <= TOUCH) return;
    // (From the shoulder; where that isn't getting it out, from the elbow.)
    const joint = go >= 4 && at > 0 && go % 2 === 0 ? fore : upper;
    joint.getWorldPosition(R);
    R.subVectors(MINE, R);
    const far = R.length();
    R.cross(N);
    if (far < 1e-3 || R.lengthSq() < 1e-6) return;
    Q.setFromAxisAngle(R.normalize(), Math.min(0.35, (depth - TOUCH * 0.5) / Math.max(far, 0.3)));
    joint.parent!.getWorldQuaternion(PQ);
    joint.quaternion.premultiply(PQ).premultiply(Q).premultiply(PQ.invert());
    joint.updateMatrixWorld(true);
  }
}

/** The two in the post: the man with the ball (his ball hand stays) and the man on his back. */
export function lean(held: Posed, other: Posed, ballArm: 0 | 1 | null) {
  // (His free arm first, then the other man's two over it; once more, as each has moved.)
  for (let go = 0; go < 2; go++) {
    for (const s of [0, 1] as const) if (s !== ballArm) clearArm(held, s, other);
    for (const s of [0, 1] as const) clearArm(other, s, held);
  }
}
