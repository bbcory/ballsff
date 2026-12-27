/**
 * A man leans over with all of him and his feet stay where they are: his hips, back and head go, and his legs bend or stretch to fit. Done
 * last, on the finished pose. A foot that is up in the air goes with him.
 */
import * as THREE from "three";
import { BI } from "@/components/rebuild/athlete/athlete";

const [a, b, c, x, y, z] = Array.from({ length: 6 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
const [q, q2, qw] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const at = [new THREE.Vector3(), new THREE.Vector3()], way = [new THREE.Quaternion(), new THREE.Quaternion()], stays = [0, 0];
const over = new THREE.Quaternion();
const LEGS = [[BI.thighp, BI.shinp, BI.footp, BI.toep], [BI.thighn, BI.shinn, BI.footn, BI.toen]] as const;

/** Turns a bone by a turn of the scene's. */
function turn(o: THREE.Object3D, w: THREE.Quaternion) {
  o.parent!.getWorldQuaternion(q2);
  o.quaternion.premultiply(q.copy(q2).invert().multiply(w).multiply(q2));
  o.updateWorldMatrix(false, true);
}
/** Bends a leg so that its ankle is at `to`, the knee on the side it is on, the shoe pointing the way it did. */
function leg(thigh: THREE.Object3D, shin: THREE.Object3D, foot: THREE.Object3D, to: THREE.Vector3, as: THREE.Quaternion) {
  thigh.getWorldPosition(a), shin.getWorldPosition(b), foot.getWorldPosition(c);
  const [L1, L2] = [a.distanceTo(b), b.distanceTo(c)];
  const D = Math.min((L1 + L2) * 0.998, Math.max(Math.abs(L1 - L2) * 1.05 + 1e-4, a.distanceTo(to)));
  x.copy(b).sub(a).cross(y.copy(c).sub(b));
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0).applyQuaternion(thigh.getWorldQuaternion(q));
  x.normalize();
  const want = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2))));
  const now = Math.acos(Math.min(1, Math.max(-1, y.copy(a).sub(b).normalize().dot(z.copy(c).sub(b).normalize()))));
  turn(shin, qw.setFromAxisAngle(x, now - want));
  foot.getWorldPosition(c);
  turn(thigh, qw.setFromUnitVectors(y.copy(c).sub(a).normalize(), z.copy(to).sub(a).normalize()));
  foot.parent!.getWorldQuaternion(q2);
  foot.quaternion.copy(q2.invert().multiply(as));
  foot.updateWorldMatrix(false, true);
}

/** `root` stands upright and is turned by `back` and `side` (radians: back onto his heels, to his left). `H`: how tall he is. */
export function leanOver(root: THREE.Object3D, bones: readonly THREE.Object3D[], back: number, side: number, H: number) {
  if (Math.abs(back) < 0.004 && Math.abs(side) < 0.004) return;
  root.updateMatrixWorld(true);
  const floor = root.position.y;
  for (const s of [0, 1] as const) {
    const [, , f, t] = LEGS[s];
    bones[f]!.getWorldPosition(at[s]!);
    bones[f]!.getWorldQuaternion(way[s]!);
    // (All of it on the floor, none of it well up: in between a bit of both, or it would jump as he puts it down.)
    const u = Math.min(1, Math.max(0, ((bones[t]!.getWorldPosition(a).y - floor) / H - 0.03) / 0.09));
    stays[s] = 1 - u * u * (3 - 2 * u);
  }
  root.rotation.x = -back;
  root.rotation.z = -side;
  root.updateMatrixWorld(true);
  // (A leg is only so long: leaning far over, he comes down as much as it takes to stand on it.)
  let low = 0;
  for (const s of [0, 1] as const) {
    if (stays[s]! < 0.5) continue;
    const [th, sh, f] = LEGS[s];
    bones[th]!.getWorldPosition(a);
    const long = 0.985 * (a.distanceTo(bones[sh]!.getWorldPosition(b)) + b.distanceTo(bones[f]!.getWorldPosition(c)));
    const flat = Math.hypot(a.x - at[s]!.x, a.z - at[s]!.z);
    low = Math.max(low, a.y - at[s]!.y - Math.sqrt(Math.max(0, long * long - flat * flat)));
  }
  if (low > 0) {
    root.position.y -= Math.min(low, 0.16 * H);
    root.updateMatrixWorld(true);
  }
  for (const s of [0, 1] as const) {
    if (stays[s]! < 0.01) continue;
    const [th, sh, f] = LEGS[s];
    at[s]!.lerp(bones[f]!.getWorldPosition(a), 1 - stays[s]!);
    way[s]!.slerp(bones[f]!.getWorldQuaternion(over), 1 - stays[s]!);
    leg(bones[th]!, bones[sh]!, bones[f]!, at[s]!, way[s]!);
  }
}
