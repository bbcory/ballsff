/**
 * His face on a career night on the bench (arcade), where the camera is close. The face is only numbers his head's paint reads
 * (athlete/mood.ts), so nobody without an arcade head changes, and no pack is waited for. After one of theirs he also turns his head
 * from it, toward us: without that the face was never seen, he was watching the far basket.
 */
import * as THREE from "three";
import type { Athlete } from "../../athlete/athlete";
import { BI } from "../../athlete/athlete";
import { Face, type Features } from "../../athlete/mood";

/** What one man wears just now. `ball`: his eyes are on it. */
export interface SceneFace {
  f: Partial<Features>;
  ball?: boolean;
  /** His head turned from the game toward the camera (0..1). */
  away?: number;
}
export type SceneLooks = ReadonlyMap<number, SceneFace>;

/** Set: lips together, brows down. */
export const JAW: Partial<Features> = { press: 0.9, inner: -0.6, brow: -0.4, frown: 0.6, eyes: -0.15, smile: -0.2 };
export const SHOUT: Partial<Features> = { open: 0.8, smile: 0.6, teeth: 1, wide: 0.2, brow: 0.5, inner: -0.2, under: 0.4, fold: 0.6 };
export const GRIN: Partial<Features> = { smile: 1, open: 0.45, teeth: 1, wide: 0.35, under: 0.75, brow: 0.3, fold: 0.6 };
export const NOD: Partial<Features> = { smile: 0.55, brow: 0.3, under: 0.4 };
export const WINCE: Partial<Features> = { smile: -0.7, press: 0.6, inner: -0.5, eyes: -0.6, under: 0.6, frown: 0.9, fold: 0.5 };

const part = (f: Partial<Features>, k: number): Partial<Features> => Object.fromEntries(Object.entries(f).map(([n, v]) => [n, v * k]));

/** How long a basket stays on his face, seconds. */
const HELD = 1.5;

/**
 * On the bench, `t` seconds in. `baskets` are the ones the scene shows, `cheers` the good moments, `lead` his team's lead on the board
 * (negative: behind), `up` when he is called (never, if he is not going back).
 */
export function benchLook(t: number, o: { baskets: { at: number; ours: boolean }[]; cheers: number[]; lead: number; up: number | null }): Partial<Features> {
  if (o.up !== null && t >= o.up) return JAW;
  const b = o.baskets.find((p) => t >= p.at && t < p.at + HELD);
  if (b) {
    // (Far behind, one of ours is no shout; far ahead, one of theirs is nothing to wince at.)
    if (b.ours) return o.lead > -12 ? SHOUT : NOD;
    return o.lead < 12 ? WINCE : part(JAW, 0.4);
  }
  if (o.cheers.some((c) => t >= c && t < c + HELD)) return o.lead > -12 ? GRIN : NOD;
  return { frown: 0.15 };
}

/** How much of the way to us his head is, `t` seconds in: off the ball just after one of theirs that hurts, back about a second later. */
export function awayAt(t: number, o: { baskets: { at: number; ours: boolean }[]; lead: number; up: number | null }): number {
  if (o.lead >= 12 || (o.up !== null && t >= o.up)) return 0;
  const ramp = (u: number) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };
  return Math.max(0, ...o.baskets.filter((p) => !p.ours).map((p) => ramp((t - p.at - 0.1) / 0.25) * ramp((p.at + 1.45 - t) / 0.3)));
}
/** The furthest his head goes round from the way he sits. */
const NECK = 1.3;
/** Pure: the turn (radians) that takes a head facing `head` toward `eye`, as far as a neck goes from a body facing `body`. */
export function turnTo(head: number, body: number, eye: number): number {
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const to = body + Math.max(-NECK, Math.min(NECK, wrap(eye - body)));
  return wrap(to - head);
}

const _to = new THREE.Vector3(), _at = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const _head = new THREE.Quaternion(), _parent = new THREE.Quaternion(), _turn = new THREE.Quaternion();
/** Pure: how far to his left (−1..1) the ball is, from where he stands and faces. */
export function gazeAt(yaw: number, dx: number, dz: number): number {
  let a = Math.atan2(dx, dz) - yaw;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.max(-1, Math.min(1, a / 0.8));
}

/** The faces of one court's men while a scene is up. */
export class SceneFaces {
  private readonly of = new Map<Athlete, Face>();
  private readonly turned = new Map<Athlete, number>();
  private face(a: Athlete) {
    let f = this.of.get(a);
    if (!f) this.of.set(a, (f = new Face(a, 0, false)));
    return f;
  }
  apply(looks: SceneLooks, rigs: readonly { built: Athlete | null }[], ball: THREE.Vector3 | null, dt: number, cut: boolean) {
    if (cut) this.clear();
    for (const [i, w] of looks) {
      const r = rigs[i];
      const a = r?.built;
      if (!a) continue;
      let f = w.f;
      if (w.ball && ball) {
        a.root.getWorldPosition(_at);
        _to.copy(ball).sub(_at);
        a.root.getWorldDirection(_at);
        f = { ...f, left: gazeAt(Math.atan2(_at.x, _at.z), _to.x, _to.z) };
      }
      const face = this.face(a);
      face.wears(f);
      if (cut) face.still();
      face.frame(dt);
      this.turned.set(a, w.away ?? 0);
    }
  }
  /** After he is posed and before he is drawn (the pose is made anew each picture): the heads that look away from the game. */
  heads(eye: THREE.Vector3) {
    for (const [a, k] of this.turned) {
      const bone = a.bones[BI.head];
      if (!bone?.parent || k <= 0.001) continue;
      bone.getWorldQuaternion(_head);
      _to.set(0, 0, 1).applyQuaternion(_head);
      a.root.getWorldDirection(_at);
      const head = Math.atan2(_to.x, _to.z), body = Math.atan2(_at.x, _at.z);
      bone.getWorldPosition(_at);
      _turn.setFromAxisAngle(_up, k * turnTo(head, body, Math.atan2(eye.x - _at.x, eye.z - _at.z)));
      bone.parent.getWorldQuaternion(_parent);
      bone.quaternion.copy(_parent.invert().multiply(_turn.multiply(_head)));
    }
  }
  /** Every one of them back to his own face. */
  clear() {
    this.turned.clear();
    for (const f of this.of.values()) (f.feels("calm"), f.still(), f.frame(0));
  }
}
