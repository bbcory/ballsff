/**
 * Arcade football: the arm of a man who reaches for the runner and doesn't get him slides along the runner's body, not through it (a beaten tackler's glove came out of the front of a thigh). His arm is turned
 * a little at the shoulder, to the side of the leg or the trunk it is on already, just so far that they touch. A picture only.
 */
import * as THREE from "three";

/** One arm: how it is turned just now (axis times angle, in the world), and to which side of which bar it was led. */
export interface Arm { turn: THREE.Vector3; side: number; bar: number }
export const armFor = (): Arm => ({ turn: new THREE.Vector3(), side: 0, bar: -1 });
/** The other man's bars (pads.ts) an arm must not go through: trunk, thighs; how thick with the arm on it (yards). */
const THROUGH: readonly (readonly [bar: number, r: number])[] = [[0, 0.2], [3, 0.125], [4, 0.125]];
/** No arm is turned further than this (radians). */
export const FAR = 0.75;
/** His glove goes on past the wrist by this much (yards). */
const GLOVE = 0.1;
const [_s, _e, _hand, _h, _a, _u, _b, _p, _c, _w, _n, _x, _want] = Array.from({ length: 13 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
const [_q, _pq, _inv] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];

/**
 * How the arm from shoulder `s` (elbow `e`, wrist `h`) has to be turned so that nothing of its forearm and glove is in `bars`: written to `out` (axis times angle). `arm` remembers the side, so that it never
 * changes its mind half way across.
 */
export function wayRound(s: THREE.Vector3, e: THREE.Vector3, h: THREE.Vector3, bars: Float64Array, arm: Arm, out: THREE.Vector3): THREE.Vector3 {
  out.set(0, 0, 0);
  // The forearm and the glove on it.
  _a.subVectors(h, e);
  const long = _a.length() || 1;
  _a.multiplyScalar(1 / long);
  _h.copy(h).addScaledVector(_a, GLOVE);
  let deep = 0, at = -1;
  for (const [i, r] of THROUGH) {
    const k = i * 6;
    _b.set(bars[k]!, bars[k + 1]!, bars[k + 2]!);
    _u.set(bars[k + 3]!, bars[k + 4]!, bars[k + 5]!).sub(_b);
    // Where the two bars are nearest to each other.
    const full = long + GLOVE, uu = _u.lengthSq() || 1e-9;
    _w.subVectors(e, _b);
    const b = _a.dot(_u), c = _a.dot(_w), f = _u.dot(_w), den = uu - b * b;
    let m = den > 1e-9 ? THREE.MathUtils.clamp((b * f - c * uu) / den, 0, full) : 0;
    const t = THREE.MathUtils.clamp((b * m + f) / uu, 0, 1);
    m = THREE.MathUtils.clamp(b * t - c, 0, full);
    _p.copy(e).addScaledVector(_a, m);
    _c.copy(_b).addScaledVector(_u, t);
    // To one side of it: across the leg and across his arm.
    _n.crossVectors(_a, _u);
    if (_n.lengthSq() < 1e-6) continue;
    _n.normalize();
    _x.subVectors(_p, _c);
    const off = _x.dot(_n), near = _x.length(), side = arm.bar === i && arm.side ? arm.side : off >= 0 ? 1 : -1;
    // (Past it already, on the wrong side: all the way back round.)
    const need = near < r || (arm.bar === i && off * side < 0 && near < r * 2.5) ? r - off * side : 0;
    if (need <= deep) continue;
    [deep, at] = [need, i];
    arm.side = side;
    const reach = _x.subVectors(_p, s).length() || 1;
    out.crossVectors(_x, _n.multiplyScalar(side)).normalize().multiplyScalar(Math.min(FAR, need / reach));
  }
  arm.bar = at;
  if (at < 0) arm.side = 0;
  return out;
}
/** Leads one arm round another man (`bars`; null: nobody there, and it comes back softly). `bones`: shoulder, elbow, wrist. */
export function armOff(bones: readonly [THREE.Object3D, THREE.Object3D, THREE.Object3D], bars: Float64Array | null, arm: Arm, dt: number): boolean {
  const [upper, lower, hand] = bones;
  if (bars) {
    const at = (o: THREE.Object3D, v: THREE.Vector3) => v.setFromMatrixPosition(o.matrixWorld);
    wayRound(at(upper, _s), at(lower, _e), at(hand, _hand), bars, arm, _want);
  } else (_want.set(0, 0, 0), (arm.bar = -1), (arm.side = 0));
  // (Quickly there, slowly back: an arm glides.)
  arm.turn.lerp(_want, 1 - Math.exp(-(_want.lengthSq() > arm.turn.lengthSq() ? 26 : 7) * dt));
  const far = arm.turn.length();
  if (far < 0.003) return (arm.turn.set(0, 0, 0), false);
  _q.setFromAxisAngle(_x.copy(arm.turn).multiplyScalar(1 / far), far);
  // (Turned in the world, said in his shoulder's own way of counting.)
  upper.parent!.getWorldQuaternion(_pq);
  upper.quaternion.premultiply(_q.premultiply(_inv.copy(_pq).invert()).multiply(_pq));
  upper.updateWorldMatrix(false, true);
  return true;
}
