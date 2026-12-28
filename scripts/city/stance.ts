/**
 * City · how the full people hold their arms. The game's own standing pose is a player's: arms out, palms to the front. A street's people stand some one
 * way and some another, each their own: arms hanging, hands in pockets, folded, behind the back, one on a hip, one at the chin. Set once, when they are
 * made (a breath moves the chest and the arms go with it), so it costs nothing a picture. Walkers' arms are brought in by the same measure.
 * Heights and places are in the body's own units (`ath.H`), + x their left, + z their front.
 */
import * as THREE from "three";
import { type Athlete, BI } from "@/components/rebuild/athlete/athlete";

type At = readonly [number, number, number];
/** Where a wrist goes and what its palm faces; [0] the left arm, [1] the right. */
type Stance = readonly [readonly [At, At], readonly [At, At]];
const HANG: readonly [At, At] = [[0.135, 0.47, 0.02], [0.05, 0.45, 0.02]];
const POCKET: readonly [At, At] = [[0.105, 0.525, 0.055], [0.05, 0.5, 0]];
const BEHIND: readonly [At, At] = [[0.04, 0.53, -0.095], [0.02, 0.53, -0.3]];
const right = ([[x, y, z], [a, b, c]]: readonly [At, At]): readonly [At, At] => [[-x, y, z], [-a, b, c]];
export const STANCES: readonly Stance[] = [
  [HANG, right(HANG)],
  [POCKET, right(POCKET)],
  // Arms folded.
  [[[-0.055, 0.665, 0.125], [-0.05, 0.66, 0]], [[0.065, 0.695, 0.12], [0.06, 0.69, 0]]],
  [BEHIND, right(BEHIND)],
  // One hand on the hip.
  [[[0.115, 0.575, 0.005], [0, 0.57, 0]], right(HANG)],
  // One hand in a pocket, the other arm hanging.
  [HANG, right(POCKET)],
  // A hand at the chin, the other arm under its elbow.
  [[[0.015, 0.775, 0.11], [0, 0.82, 0.06]], [[0.085, 0.665, 0.12], [0.06, 0.66, 0]]],
];
const [_at, _face] = [new THREE.Vector3(), new THREE.Vector3()];
/** One arm (0 left, 1 right) to a place, `k` of the way. */
export function arm(ath: Athlete, s: 0 | 1, [at, face]: readonly [At, At], k = 1): void {
  ath.root.updateMatrixWorld(true);
  ath.stretch(s, ath.root.localToWorld(_at.set(...at).multiplyScalar(ath.H)), k);
  ath.root.updateMatrixWorld(true);
  ath.hug(s, ath.root.localToWorld(_face.set(...face).multiplyScalar(ath.H)), 0, k);
}
/** Their own way of standing; `free`: which arms have nothing else to do. */
export function stand(ath: Athlete, own: number, free: readonly [boolean, boolean], k = 1): void {
  const way = STANCES[own % STANCES.length]!;
  // (With one arm busy the other just hangs: half of "folded" is nothing.)
  const both = free[0] && free[1];
  if (free[0]) arm(ath, 0, both ? way[0] : HANG, k);
  if (free[1]) arm(ath, 1, both ? way[1] : right(HANG), k);
}
/** A walker's arms: nearer the sides, palms to the legs. Every picture, after the walk has set them. */
export function swingIn(ath: Athlete, free: readonly [boolean, boolean]): void {
  const fore = _face.set(0, 0, 1).applyQuaternion(ath.root.quaternion).clone();
  ([[BI.armp, BI.handp, 1], [BI.armn, BI.handn, -1]] as const).forEach(([a, h, s], k) => {
    if (!free[k]) return;
    ath.bones[a]!.rotateOnWorldAxis(_at.copy(fore), -s * 0.16);
    ath.bones[a]!.updateWorldMatrix(false, true);
    const hand = ath.root.worldToLocal(ath.bones[h]!.getWorldPosition(_at));
    ath.hug(k as 0 | 1, ath.root.localToWorld(hand.set(0, hand.y, hand.z)), 0, 0.85);
  });
}
/** A hello to somebody who comes by: `u` 0 to 1 through it. `how`: a wave, or a hand held up to be slapped. */
export function hello(ath: Athlete, s: 0 | 1, u: number, how: "wave" | "five"): void {
  const k = Math.max(0, Math.min(1, u * 4, (1 - u) * 4)), sx = s ? -1 : 1;
  const x = sx * (how === "wave" ? 0.2 + 0.045 * Math.sin(u * 26) : 0.17);
  const at: At = how === "wave" ? [x, 0.93, 0.08] : [x, 0.87, 0.2];
  arm(ath, s, [at, [x, at[1], 1]], k * k * (3 - 2 * k));
}
