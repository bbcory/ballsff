/**
 * Faces where the camera is close (arcade): the walk-in before a game, and a career night on the bench. A scene says who wears what at
 * this moment; only numbers his head's paint reads (athlete/mood.ts), so nobody without an arcade head changes, and no pack is waited for.
 */
import * as THREE from "three";
import type { Athlete } from "../../athlete/athlete";
import { Face, type Features } from "../../athlete/mood";

/** What one man wears just now. `ball`: his eyes are on it. */
export interface SceneFace {
  f: Partial<Features>;
  ball?: boolean;
}
export type SceneLooks = ReadonlyMap<number, SceneFace>;

export const CALM: Partial<Features> = {};
/** Set: lips together, brows down. */
export const JAW: Partial<Features> = { press: 0.9, inner: -0.6, brow: -0.4, frown: 0.6, eyes: -0.15, smile: -0.2 };
export const SHOUT: Partial<Features> = { open: 0.8, smile: 0.6, teeth: 1, wide: 0.2, brow: 0.5, inner: -0.2, under: 0.4, fold: 0.6 };
export const GRIN: Partial<Features> = { smile: 1, open: 0.45, teeth: 1, wide: 0.35, under: 0.75, brow: 0.3, fold: 0.6 };
export const NOD: Partial<Features> = { smile: 0.55, brow: 0.3, under: 0.4 };
export const SHUT: Partial<Features> = { eyes: -3.3, under: 0.9, press: 0.25, brow: -0.1 };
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

/** The walk-in: the man who comes through, `t` of `T` seconds. */
export function starLook(t: number, T: number): Partial<Features> {
  return t < T * 0.45 ? GRIN : SHOUT;
}
/** Those he goes by, by their place in the line (0..): each his own. */
export function lineLook(k: number, t: number, T: number): SceneFace {
  const near = t > T * 0.35;
  return [
    { f: near ? SHOUT : JAW, ball: true },
    { f: near ? GRIN : NOD, ball: true },
    { f: near ? NOD : CALM, ball: true },
    { f: near ? SHOUT : GRIN, ball: true },
  ][k % 4]!;
}
/** Hands in, then the break: set jaws, one with his eyes shut, all of them shouting as it breaks. The road team quieter. */
export function huddleLook(k: number, home: boolean, t: number, T: number, star: boolean): Partial<Features> {
  if (!home) return part(k % 2 ? JAW : CALM, 0.6);
  if (t > T * 0.6) return star || k % 3 !== 2 ? SHOUT : GRIN;
  if (star) return JAW;
  return [JAW, SHUT, CALM, JAW, GRIN][k % 5]!;
}

const _to = new THREE.Vector3(), _at = new THREE.Vector3();
/** Pure: how far to his left (−1..1) the ball is, from where he stands and faces. */
export function gazeAt(yaw: number, dx: number, dz: number): number {
  let a = Math.atan2(dx, dz) - yaw;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  return Math.max(-1, Math.min(1, a / 0.8));
}

/** The faces of one court's men while a scene is up. */
export class SceneFaces {
  private readonly of = new Map<Athlete, Face>();
  private face(a: Athlete) {
    let f = this.of.get(a);
    if (!f) this.of.set(a, (f = new Face(a, 0, false)));
    return f;
  }
  apply(looks: SceneLooks, rigs: readonly { ath?: Athlete | null; root: THREE.Object3D }[], ball: THREE.Vector3 | null, dt: number, cut: boolean) {
    if (cut) this.clear();
    for (const [i, w] of looks) {
      const r = rigs[i];
      if (!r?.ath) continue;
      let f = w.f;
      if (w.ball && ball) {
        r.ath.root.getWorldPosition(_at);
        _to.copy(ball).sub(_at);
        r.ath.root.getWorldDirection(_at);
        f = { ...f, left: gazeAt(Math.atan2(_at.x, _at.z), _to.x, _to.z) };
      }
      const face = this.face(r.ath);
      face.wears(f);
      if (cut) face.still();
      face.frame(dt);
    }
  }
  /** Every one of them back to his own face. */
  clear() {
    for (const f of this.of.values()) (f.feels("calm"), f.still(), f.frame(0));
  }
}
