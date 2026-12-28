/**
 * City · how a full person walks, and the hello to somebody who comes by. The arms go where stance.ts's `arm` puts them.
 * Heights and places are in the body's own units (`ath.H`), + x their left, + z their front.
 */
import * as THREE from "three";
import { type Athlete, BI } from "@/components/rebuild/athlete/athlete";
import { arm } from "./stance";

const [_at, _face] = [new THREE.Vector3(), new THREE.Vector3()];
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
  const x = sx * (how === "wave" ? 0.2 + 0.045 * Math.sin(u * 26) : 0.23);
  const at: [number, number, number] = how === "wave" ? [x, 0.93, 0.08] : [x, 0.9, 0.07];
  arm(ath, s, [at, [x, at[1], 1]], k * k * (3 - 2 * k));
}
