/**
 * How deep two drawn men are in each other: every man as capsules along his bones (trunk, head, arms, legs), measured where he is drawn, not where the rules have him.
 * In centimeters; below nothing = that much air between them. `deep`: trunk, head and thighs only, what one really sees as "through each other".
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from "three";
import { BI } from "../../src/components/rebuild/athlete/athlete";
const CM = 91.44, B = BI as Record<string, number>;
/** From, to, how thick (centimeters, a man in light clothes), one of the thick parts. */
const PARTS: [string, string, number, boolean][] = [
  ["hips", "chest", 15, true], ["chest", "neck", 15, true], ["neck", "head", 9, true],
  ["thighp", "shinp", 8, true], ["thighn", "shinn", 8, true], ["shinp", "footp", 5.5, false], ["shinn", "footn", 5.5, false],
  ["armp", "forep", 5, false], ["armn", "foren", 5, false], ["forep", "handp", 4, false], ["foren", "handn", 4, false],
];
const NAMES = ["belly", "chest", "head", "thigh", "thigh"];
export interface Body { id: string; seg: { a: THREE.Vector3; b: THREE.Vector3; r: number; thick: boolean }[]; mid: THREE.Vector3 }
export function bodyOf(id: string, rig: any): Body | null {
  if (!rig?.root?.visible || !rig.ath?.bones) return null;
  rig.ath.root.updateWorldMatrix(true, true);
  const at = (n: string) => rig.ath.bones[B[n]!].getWorldPosition(new THREE.Vector3()).multiplyScalar(CM) as THREE.Vector3;
  const seg = PARTS.map(([a, b, r, thick]) => ({ a: at(a), b: at(b), r, thick }));
  // (The head goes on past its joint.)
  const h = seg[2]!; h.b.addScaledVector(h.b.clone().sub(h.a).normalize(), 12);
  return { id, seg, mid: seg[0]!.a.clone() };
}
/** Nearest two points of two stretches. */
function near(p1: THREE.Vector3, q1: THREE.Vector3, p2: THREE.Vector3, q2: THREE.Vector3): number {
  const d1 = q1.clone().sub(p1), d2 = q2.clone().sub(p2), r = p1.clone().sub(p2), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b, cl = (x: number) => Math.max(0, Math.min(1, x));
  let s = den > 1e-6 ? cl((b * f - c * e) / den) : 0, t = (b * s + f) / (e || 1);
  if (t < 0) (t = 0), (s = cl(-c / (a || 1)));
  else if (t > 1) (t = 1), (s = cl((b - c) / (a || 1)));
  return p1.clone().addScaledVector(d1, s).distanceTo(p2.clone().addScaledVector(d2, t));
}
/** `trunk`: hips to neck only (Football catch's count goes by that). */
export function overlap(x: Body, y: Body): { any: number; deep: number; trunk: number; /** Which parts are the deepest. */ parts: string } {
  if (x.mid.distanceTo(y.mid) > 260) return { any: -99, deep: -99, trunk: -99, parts: "" };
  let any = -99, deep = -99, trunk = -99, parts = "";
  for (const [i, a] of x.seg.entries()) for (const [j, b] of y.seg.entries()) {
    const d = a.r + b.r - near(a.a, a.b, b.a, b.b);
    if (d > any) any = d;
    if (a.thick && b.thick && d > deep) (deep = d), (parts = [NAMES[i], NAMES[j]].sort().join("-"));
    if (a.r > 14 && b.r > 14 && d > trunk) trunk = d;
  }
  return { any, deep, trunk, parts };
}
