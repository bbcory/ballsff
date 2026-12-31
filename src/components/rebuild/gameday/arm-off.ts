/**
 * Arcade football: the arm of a man who reaches for the runner and doesn't get him slides along the runner's body, not through it (a beaten tackler's glove came out of the front of a thigh). His arm is turned
 * a little at the shoulder: of all ways to turn it, the one that is clear of the runner's trunk and both his legs soonest. A picture only.
 */
import * as THREE from "three";

/** One arm: how it is turned just now (axis times angle, in the world), and which way it was led (-1: not at all). */
export interface Arm { turn: THREE.Vector3; /** How deep it would have been on the last picture without being led (yards; below nothing: clear). */ was: number; /** How much thicker the other counts for him just now: he looks ahead (yards, fading). */ more: number; /** How it was turned on the last picture: what it would cost to turn round at once. */ step: THREE.Vector3 }
export const armFor = (): Arm => ({ turn: new THREE.Vector3(), was: -9, more: 0, step: new THREE.Vector3() });
/** The other man's bars (pads.ts) an arm must not go through: trunk, thighs; how thick as the arcade draws them, with the arm on it (yards). */
const THROUGH: readonly (readonly [bar: number, r: number])[] = [[0, 0.25], [1, 0.25], [3, 0.2], [4, 0.2]];
/** No arm is turned further than this (radians), tried in so many steps and so many ways round. */
export const FAR = 1.2;
const STEPS = 12, WAYS = 12;
/** A bigger turn costs this much more than a smaller one just as near; and how fast it comes back (a second). */
const SMALL = 0.25, BACK = 10, ROUND = 0.8;
/** If none is clear: so much shallower has a way to be for each radian it is further off (yards). Else he changes his mind all the time. */
const FARTHER = 0.1;
/** It comes back only with this much air (yards), and never turns faster than this (radians a second). */
const AIR = 0.03, FASTEST = 18;
/** His glove goes on past the wrist by this much (yards). */
const GLOVE = 0.1;
const [_s, _e, _h, _p, _q1, _a, _u, _w, _x, _y, _want] = Array.from({ length: 11 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
const [_q, _pq, _inv] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];

/** His own legs, for a runner's arms: only what really is in the thigh (it swings close by at every step), and never his own trunk. */
const OWN: typeof THROUGH = [[3, 0.17], [4, 0.17]];
let thick = THROUGH;
/** He sees it coming: led as if the other were as much thicker as the arm will be deeper in so many seconds, but never more than this (yards). A swinging arm that only gave way once it was inside was in him for two to four pictures. */
const AHEAD = 0.08, AHEAD_MOST = 0.16;
let more = 0;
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
    most = Math.max(most, r + more - _w.addScaledVector(_a, m).addScaledVector(_u, -t).length());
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
/** How deep his forearm and glove are in the other, or too far across him, with the arm turned by `t` (axis times angle) at the shoulder. */
function deepAt(t: THREE.Vector3, s: THREE.Vector3, e: THREE.Vector3, h: THREE.Vector3, bars: Float64Array): number {
  const a = t.length();
  if (a < 1e-4) return Math.max(inside(e, h, bars), across(s, h, bars));
  _q.setFromAxisAngle(_t.copy(t).multiplyScalar(1 / a), a);
  _p.subVectors(e, s).applyQuaternion(_q).add(s);
  _q1.subVectors(h, s).applyQuaternion(_q).add(s);
  return Math.max(inside(_p, _q1, bars), across(s, _q1, bars));
}
/**
 * How the arm from shoulder `s` (elbow `e`, wrist `h`) has to be turned so that nothing of its forearm and glove is in `bars`: written to `out` (axis times angle). It goes on from how it is turned just
 * now: softly back as long as that is clear, else the nearest way that is. (The smallest turn was taken before, and what was left of an old one carried the arm into him on its way back.)
 */
export function wayRound(s: THREE.Vector3, e: THREE.Vector3, h: THREE.Vector3, bars: Float64Array, arm: Arm, out: THREE.Vector3, dt = 0): THREE.Vector3 {
  _h.subVectors(h, e).normalize().multiplyScalar(GLOVE).add(h);
  more = 0;
  const deep0 = inside(e, _h, bars), comes = arm.was > -1 && dt > 0 ? (deep0 - arm.was) / dt : 0;
  arm.was = deep0;
  // (His own legs swing by at every step: nothing to look ahead for.)
  if (thick !== OWN) more = arm.more = Math.max(arm.more * Math.exp(-6 * dt), Math.min(AHEAD_MOST, Math.max(0, comes) * AHEAD));
  out.copy(arm.turn).multiplyScalar(Math.exp(-BACK * dt));
  if (out.lengthSq() < 1e-5) out.set(0, 0, 0);
  let least = deepAt(out, s, e, _h, bars);
  if (least <= (arm.turn.lengthSq() ? -AIR : 0)) return out;
  // (Clear, but only just: he holds it there. Back and in and out again, an arm trembles.)
  if (deepAt(arm.turn, s, e, _h, bars) <= 0) return out.copy(arm.turn);
  // Two ways across his arm: level, and up.
  _dir.subVectors(_h, s).normalize();
  _x.crossVectors(_dir, _up);
  if (_x.lengthSq() < 1e-4) _x.set(1, 0, 0);
  _x.normalize();
  _y.crossVectors(_dir, _x).normalize();
  const swings = arm.step.length();
  let best = 1e9;
  for (let k = 0; k < WAYS; k++) {
    const a = (k / WAYS) * Math.PI * 2, [cx, cy] = [Math.cos(a), Math.sin(a)];
    // (Not at all is one of the ways, too.)
    for (let n = k ? 1 : 0; n <= STEPS; n++) {
      const angle = (n / STEPS) * FAR;
      _c.copy(_x).multiplyScalar(cx).addScaledVector(_y, cy).multiplyScalar(angle);
      let cost = _c.distanceTo(arm.turn) + angle * SMALL;
      if (cost >= best) continue;
      // (Going one way and straight back is what one sees first: that has to be worth it.)
      if (swings > 0.08) cost += Math.max(0, -_d.subVectors(_c, arm.turn).dot(arm.step) / (swings * (_d.length() || 1))) * ROUND;
      if (cost >= best) continue;
      const deep = deepAt(_c, s, e, _h, bars);
      if (deep <= 0) (best = cost), out.copy(_c);
      // (Not clear, but better than anything so far: taken if nothing is.)
      else if (best > 1e8 && deep + cost * FARTHER < least - 0.02) (least = deep + cost * FARTHER), out.copy(_c);
    }
  }
  return out;
}
/** Leads one arm round another man (`bars`; null: nobody there, and it comes back softly). `bones`: shoulder, elbow, wrist. */
export function armOff(bones: readonly [THREE.Object3D, THREE.Object3D, THREE.Object3D], bars: Float64Array | null, arm: Arm, dt: number, /** The bars are his own. */ own = false): boolean {
  thick = own ? OWN : THROUGH;
  const [upper, lower, hand] = bones;
  if (bars) wayRound(_s.setFromMatrixPosition(upper.matrixWorld), _e.setFromMatrixPosition(lower.matrixWorld), _hand.setFromMatrixPosition(hand.matrixWorld), bars, arm, _want, dt);
  else (_want.copy(arm.turn).multiplyScalar(Math.exp(-BACK * dt)), (arm.was = -9), (arm.more = 0));
  // (Quickly there; back it comes softly by itself.)
  arm.step.copy(arm.turn).negate();
  arm.turn.lerp(_want, Math.min(1 - Math.exp(-60 * dt), ((own ? FASTEST : FASTEST * 2.2) * dt) / (arm.turn.distanceTo(_want) || 1)));
  arm.step.add(arm.turn);
  const far = arm.turn.length();
  if (far < 0.003) return (arm.turn.set(0, 0, 0), false);
  _q.setFromAxisAngle(_x.copy(arm.turn).multiplyScalar(1 / far), far);
  // (Turned in the world, said in his shoulder's own way of counting.)
  upper.parent!.getWorldQuaternion(_pq);
  upper.quaternion.premultiply(_q.premultiply(_inv.copy(_pq).invert()).multiply(_pq));
  upper.updateWorldMatrix(false, true);
  return true;
}
const [_d, _t, _c, _dir, _up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
const _hand = new THREE.Vector3();
