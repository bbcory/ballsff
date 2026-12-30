/**
 * Nobody's hand or forearm is drawn inside somebody else (arcade). Five on five the bodies are kept apart already; what still went through was arms: running
 * past each other, standing beside each other, boxing out. Here an arm that is in another man's chest, belly or hips is turned at the shoulder until it
 * lies against him, softly, and goes back by itself.
 *
 * Only the drawing, after everybody is posed. Left alone: whoever has the ball, shoots, jumps or is about to catch, and moves two men make together.
 */
import * as THREE from "three";
import { type Athlete, BI } from "../../athlete/athlete";

export const OFF = {
  /** So much air there is left between them (feet), and the most an arm is moved. */
  air: 0.05,
  most: 1.3,
  /** How quickly it gives way, and goes back (a second). */
  gives: 30,
  back: 11,
  /** Further apart than this nobody reaches anybody. */
  near: 5.5,
} as const;
/** A body, as half as wide and half as deep as it is there (measured on the drawn men, against how far apart their shoulders are). */
const PARTS = [
  { b: "chest", w: 0.62, d: 0.5 },
  { b: "spine", w: 0.54, d: 0.46 },
  { b: "hips", w: 0.55, d: 0.4 },
] as const;
const TALL = 0.45;

/** Pure: a point `x` across and `z` in front of the middle of a body so wide and deep: how to get it out the short way, or null if it isn't in it. */
export function outOf(x: number, z: number, w: number, d: number): [number, number] | null {
  const q = Math.hypot(x / w, z / d);
  if (q >= 1) return null;
  // (Right in the middle there is no short way: out at the front.)
  const [nx, nz] = q < 0.02 ? [0, 1] : [x / w / w, z / d / d], n = Math.hypot(nx, nz);
  const [ux, uz] = [nx / n, nz / n];
  // From here along that way to the edge.
  const a = (ux / w) ** 2 + (uz / d) ** 2, b = (x * ux) / w / w + (z * uz) / d / d, c = q * q - 1;
  const t = (-b + Math.sqrt(b * b - a * c)) / a + OFF.air;
  return [ux * t, uz * t];
}

/** Whoever is on the floor, as the court has him. `free`: his arms may be moved just now. */
export interface Body {
  built: Athlete | null;
  free: boolean;
}
interface Torso {
  at: THREE.Vector3[];
  /** Across him, on the floor. */
  rx: number;
  rz: number;
  wide: number;
}
const V = () => new THREE.Vector3();
const _p = V(), _s = V(), _a = V(), _b = V(), _w = V();
const _q = new THREE.Quaternion(), _up = new THREE.Quaternion(), _own = new THREE.Quaternion();

export class HandsOff {
  private readonly held = new Map<string, THREE.Vector4>();
  private readonly torsos: (Torso | null)[] = [];
  private torso(a: Athlete): Torso {
    const g = (k: number, o: THREE.Vector3) => a.bones[k]!.getWorldPosition(o);
    g(BI.armp, _a), g(BI.armn, _b);
    const [x, z] = [_a.x - _b.x, _a.z - _b.z], l = Math.hypot(x, z) || 1;
    return { at: PARTS.map((p) => g(BI[p.b], V())), rx: x / l, rz: z / l, wide: Math.max(1.2, _a.distanceTo(_b)) };
  }
  step(men: readonly Body[], dt: number, snap: boolean) {
    this.torsos.length = 0;
    const hips = men.map((m) => (m.built ? m.built.root.getWorldPosition(V()) : null));
    men.forEach((m, i) => {
      const a = m.built;
      if (!a) return;
      const by = men.map((_, j) => j).filter((j) => j !== i && hips[j] && Math.hypot(hips[j]!.x - hips[i]!.x, hips[j]!.z - hips[i]!.z) < OFF.near);
      for (const s of [0, 1] as const) {
        const key = `${i}${s}`;
        let was = this.held.get(key);
        const [arm, fore, hand] = s ? [BI.armn, BI.foren, BI.handn] : [BI.armp, BI.forep, BI.handp];
        const bone: THREE.Bone = a.bones[arm]!;
        let [px, pz] = [0, 0];
        if (m.free && by.length) {
          _own.copy(bone.quaternion);
          // (Out of one part of him, or of one man, it can be in the next: asked again as it would be then.)
          for (let again = 0; again < 3; again++) {
            const o = this.deepest(a, arm, fore, hand, by, men);
            if (!o) break;
            (px += o[0]), (pz += o[1]);
            const l = Math.hypot(px, pz);
            if (l > OFF.most) (px *= OFF.most / l), (pz *= OFF.most / l);
            bone.quaternion.copy(_own), this.turn(a, bone, hand, px, pz);
          }
          if (px || pz) bone.quaternion.copy(_own), bone.updateMatrixWorld(true);
        }
        const most = Math.hypot(px, pz);
        if (!most && !was) continue;
        if (!was) this.held.set(key, (was = new THREE.Vector4()));
        // (It begins and ends softly, with its own speed (z, w): the place it is in him changes from one moment to the next.)
        const f = most > Math.hypot(was.x, was.y) ? OFF.gives : OFF.back;
        if (snap) was.set(px, pz, 0, 0);
        else for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
          const q = Math.min(left, 1 / 120);
          (was.z += (f * f * (px - was.x) - 2 * f * was.z) * q), (was.w += (f * f * (pz - was.y) - 2 * f * was.w) * q);
          (was.x += was.z * q), (was.y += was.w * q);
        }
        if (!most && Math.hypot(was.x, was.y) < 0.02) this.held.delete(key);
        else this.turn(a, bone, hand, was.x, was.y);
      }
    });
  }
  /** The place of his arm that is furthest in somebody, and what his hand has to do for it to be out. */
  private deepest(a: Athlete, arm: number, fore: number, hand: number, by: readonly number[], men: readonly Body[]): [number, number] | null {
    a.bones[arm]!.getWorldPosition(_s), a.bones[fore]!.getWorldPosition(_a), a.bones[hand]!.getWorldPosition(_b);
    const whole = _b.distanceTo(_s) || 1;
    let [px, pz, most] = [0, 0, 0];
    // The fingers, the wrist, the middle of the forearm, the elbow.
    for (const k of [1.35, 1, 0.5, 0]) {
      _p.copy(_a).lerp(_b, k);
      for (const j of by) {
        const t = (this.torsos[j] ??= this.torso(men[j]!.built!));
        for (const [n, part] of PARTS.entries()) {
          const c = t.at[n]!;
          if (Math.abs(_p.y - c.y) > TALL) continue;
          const [dx, dz] = [_p.x - c.x, _p.z - c.z], o = outOf(dx * t.rx + dz * t.rz, -dx * t.rz + dz * t.rx, t.wide * part.w, t.wide * part.d);
          if (!o) continue;
          // (Nearer the shoulder it is less far for the same turn.)
          const far = Math.min(1.8, whole / Math.max(0.4, _p.distanceTo(_s))), l = Math.hypot(o[0], o[1]) * far;
          if (l > most) (most = l), (px = (o[0] * t.rx - o[1] * t.rz) * far), (pz = (o[0] * t.rz + o[1] * t.rx) * far);
        }
      }
    }
    return most ? [px, pz] : null;
  }
  /** Turns his arm at the shoulder so that his hand is so much further over. */
  private turn(a: Athlete, bone: THREE.Bone, hand: number, x: number, z: number) {
    bone.updateMatrixWorld(true);
    bone.getWorldPosition(_s), a.bones[hand]!.getWorldPosition(_b);
    _a.copy(_b).sub(_s).normalize(), _w.copy(_b).sub(_s), (_w.x += x), (_w.z += z), _w.normalize();
    // The turn, said in the space the shoulder hangs in.
    bone.parent!.getWorldQuaternion(_up);
    _q.setFromUnitVectors(_a, _w).multiply(_up).premultiply(_up.invert());
    bone.quaternion.premultiply(_q);
    bone.updateMatrixWorld(true);
  }
  clear() {
    this.held.clear();
  }
}
