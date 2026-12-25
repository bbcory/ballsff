/** Standing tall for the menus: legs straight, shoulders back, arms easy at his sides, over whatever the recorded stand does. */
import * as THREE from "three";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { type Athlete, BI, STRAIGHT } from "./athlete";
import { BONES } from "./athlete-data";

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
/** `w`: how much wider and looser (the arcade man's big hands and shoes need room). */
const stance = (w: number) => BONES.map((n) => {
  const s = n.endsWith("p") ? 1 : -1;
  const side = n.slice(-1);
  const q = new THREE.Quaternion();
  if (n.startsWith("thigh")) return q.setFromEuler(_e.set(-0.03 - 0.05 * w, 0, -s * (0.055 - 0.085 * w)));
  if (n.startsWith("shin")) return q.setFromEuler(_e.set(0.05 + 0.1 * w, 0, 0));
  if (n.startsWith("foot")) return q.setFromEuler(_e.set(-0.02 - 0.05 * w, 0, s * (0.055 - 0.085 * w)));
  if (n === "chest") return q.setFromEuler(_e.set(-0.035, 0, 0));
  if (n.startsWith("arm")) return q.setFromEuler(_e.set(-0.04, 0, s * (0.13 + 0.2 * w))).multiply(STRAIGHT[BI[n]]!);
  // (Each turn is on top of the one above it.)
  if (n.startsWith("fore")) return q.setFromEuler(_e.set(-0.22 - 0.3 * w, 0, -s * (0.03 + 0.1 * w))).multiply(STRAIGHT[BI[n]]!).premultiply(_q.copy(STRAIGHT[BI[`arm${side}` as "armp"]]!).invert());
  return q;
});
const [LIFE, ARCADE] = [stance(0), stance(1)];
const PARTS = BONES.map((n, i) => (/^(hips|spine|chest|clav|arm|fore|thigh|shin|foot|toe)/.test(n) ? i : -1)).filter((i) => i >= 0);

export function standTall(ath: Athlete, k = 0.9) {
  const goal = arcadeOn() ? ARCADE : LIFE;
  for (const i of PARTS) ath.bones[i]!.quaternion.slerp(goal[i]!, /^(clav|arm|fore)/.test(BONES[i]!) ? k * 0.92 : k);
  // Straighter legs reach further down: lift him until his feet are on the floor again.
  const hips = ath.bones[BI.hips]!;
  ath.root.updateMatrixWorld(true);
  const y0 = ath.root.getWorldPosition(_v).y;
  let low = Infinity;
  for (const f of [BI.footp, BI.footn]) low = Math.min(low, ath.bones[f]!.getWorldPosition(_v).y);
  hips.position.y += 0.042 * ath.H - (low - y0);
  ath.root.updateMatrixWorld(true);
}
