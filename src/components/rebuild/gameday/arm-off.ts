/**
 * Arcade football: the arm of a man who reaches for the runner and doesn't get him slides along the runner's body, not through it (a beaten tackler's glove came out of the front of a thigh). His arm is turned
 * a little at the shoulder: of all ways to turn it, the one that is clear of the runner's trunk and both his legs soonest. A picture only.
 */
import * as THREE from "three";

/** One arm: how it is turned just now (axis times angle, in the world), and which way it was led (-1: not at all). */
export interface Arm { turn: THREE.Vector3; way: number }
export const armFor = (): Arm => ({ turn: new THREE.Vector3(), way: -1 });
/** The other man's bars (pads.ts) an arm must not go through: trunk, thighs; how thick as the arcade draws them, with the arm on it (yards). */
const THROUGH: readonly (readonly [bar: number, r: number])[] = [[0, 0.25], [1, 0.25], [3, 0.2], [4, 0.2]];
/** No arm is turned further than this (radians), tried in so many steps and so many ways round. */
export const FAR = 1.2;
const STEPS = 12, WAYS = 12;
/** Changing its mind about the way costs this much (radians): an arm that has begun to go round goes on. */
const MIND = 0.45;
/** His glove goes on past the wrist by this much (yards). */
const GLOVE = 0.1;
const [_s, _e, _h, _p, _q1, _a, _u, _w, _x, _y, _want] = Array.from({ length: 11 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
const [_q, _pq, _inv] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];

/** His own legs, for a runner's arms: only what really is in the thigh (it swings close by at every step), and never his own trunk. */
const OWN: typeof THROUGH = [[3, 0.17], [4, 0.17]];
let thick = THROUGH;
/** How deep the stretch from p to q is in those bars (yards; below nothing: clear). */
function inside(p: THREE.Vector3, q: THREE.Vector3, bars: Float64Array): number {
  _a.subVectors(q, p);
  const aa = _a.lengthSq() || 1e-9;
  let most = -9;
  for (const [i, r] of thick) {
    const k = i * 6;
    _u.set(bars[k + 3]! - bars[k]!, bars[k + 4]! - bars[k + 1]!, bars[k + 5]! - bars[k + 2]!);
    _w.set(p.x - bars[k]!, p.y - bars[k + 1]!, p.z - bars[k + 2]!);
    const uu = _u.lengthSq() || 1e-9, b = _a.dot(_u), c = _a.dot(_w), f = _u.dot(_w), den = aa * uu - b * b;
    let m = den > 1e-9 ? THREE.MathUtils.clamp((b * f - c * uu) / den, 0, 1) : 0;
    const t = THREE.MathUtils.clamp((b * m + f) / uu, 0, 1);
    m = THREE.MathUtils.clamp((b * t - c) / aa, 0, 1);
    most = Math.max(most, r - _w.addScaledVector(_a, m).addScaledVector(_u, -t).length());
  }
  return most;
}
/** On his side of the runner: how far in front of the runner's middle, seen from him, his glove at least stays (yards), so that it never lies across the runner's far leg as if it came out of it. */
const SIDE = 0.3;
/** How much too far across the runner a glove at `q` is, for a man whose shoulder is at `s` (yards; 0: not at all). */
function across(s: THREE.Vector3, q: THREE.Vector3, bars: Float64Array): number {
  if (thick === OWN) return 0;
  const [sx, sz, x, z] = [s.x - bars[0]!, s.z - bars[2]!, q.x - bars[0]!, q.z - bars[2]!], far = Math.hypot(sx, sz) || 1;
  if (Math.hypot(x, z) > 0.6 || q.y > bars[1]! + 0.95 || q.y < bars[1]! - 0.55) return 0;
  return Math.min(SIDE, far * 0.6) - (x * sx + z * sz) / far;
}
/** How the arm from shoulder `s` (elbow `e`, wrist `h`) has to be turned so that nothing of its forearm and glove is in `bars`: written to `out` (axis times angle). */
export function wayRound(s: THREE.Vector3, e: THREE.Vector3, h: THREE.Vector3, bars: Float64Array, arm: Arm, out: THREE.Vector3): THREE.Vector3 {
  out.set(0, 0, 0);
  _h.subVectors(h, e).normalize().multiplyScalar(GLOVE).add(h);
  if (Math.max(inside(e, _h, bars), across(s, _h, bars)) <= 0) {
    // (Clear by itself. Only then may it think again next time.)
    if (arm.turn.lengthSq() < 1e-4) arm.way = -1;
    return out;
  }
  // Two ways across his arm: level, and up.
  _p.subVectors(_h, s).normalize();
  _x.crossVectors(_p, _q1.set(0, 1, 0));
  if (_x.lengthSq() < 1e-4) _x.set(1, 0, 0);
  _x.normalize();
  _y.crossVectors(_p, _x).normalize();
  let best = 1e9, way = -1, least = 9;
  for (let k = 0; k < WAYS; k++) {
    const a = (k / WAYS) * Math.PI * 2, mind = arm.way < 0 ? 0 : (MIND * Math.min(Math.abs(k - arm.way), WAYS - Math.abs(k - arm.way))) / 3;
    for (let n = 1; n <= STEPS; n++) {
      const angle = (n / STEPS) * FAR;
      if (angle + mind >= best) break;
      _q.setFromAxisAngle(_p.copy(_x).multiplyScalar(Math.cos(a)).addScaledVector(_y, Math.sin(a)), angle);
      const deep = Math.max(inside(_p.subVectors(e, s).applyQuaternion(_q).add(s), _q1.subVectors(_h, s).applyQuaternion(_q).add(s), bars), across(s, _q1, bars));
      if (deep > 0 && deep >= least - 0.02) continue;
      if (deep > 0) {
        // (Not clear, but better than anything so far: taken if nothing is.)
        if (best < 1e9) continue;
        least = deep;
      } else best = angle + mind;
      way = k;
      out.copy(_x).multiplyScalar(Math.cos(a)).addScaledVector(_y, Math.sin(a)).multiplyScalar(angle);
      if (deep <= 0) break;
    }
  }
  arm.way = way;
  return out;
}
/** Leads one arm round another man (`bars`; null: nobody there, and it comes back softly). `bones`: shoulder, elbow, wrist. */
export function armOff(bones: readonly [THREE.Object3D, THREE.Object3D, THREE.Object3D], bars: Float64Array | null, arm: Arm, dt: number, /** The bars are his own. */ own = false): boolean {
  thick = own ? OWN : THROUGH;
  const [upper, lower, hand] = bones;
  if (bars) wayRound(_s.setFromMatrixPosition(upper.matrixWorld), _e.setFromMatrixPosition(lower.matrixWorld), _hand.setFromMatrixPosition(hand.matrixWorld), bars, arm, _want);
  else (_want.set(0, 0, 0), (arm.way = -1));
  // (Quickly there, slowly back: an arm glides.)
  arm.turn.lerp(_want, 1 - Math.exp(-(_want.lengthSq() > arm.turn.lengthSq() ? 60 : 7) * dt));
  const far = arm.turn.length();
  if (far < 0.003) return (arm.turn.set(0, 0, 0), false);
  _q.setFromAxisAngle(_x.copy(arm.turn).multiplyScalar(1 / far), far);
  // (Turned in the world, said in his shoulder's own way of counting.)
  upper.parent!.getWorldQuaternion(_pq);
  upper.quaternion.premultiply(_q.premultiply(_inv.copy(_pq).invert()).multiply(_pq));
  upper.updateWorldMatrix(false, true);
  return true;
}
const _hand = new THREE.Vector3();
