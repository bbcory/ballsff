import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { armFor, armOff, FAR } from "./arm-off";

/** A man's shoulder, elbow and wrist: arm straight out to z. */
const arm = (x: number) => {
  const root = new THREE.Object3D(), [s, e, h] = [new THREE.Object3D(), new THREE.Object3D(), new THREE.Object3D()];
  root.add(s); s.add(e); e.add(h);
  s.position.set(x, 1, 0); e.position.set(0, 0, 0.3); h.position.set(0, 0, 0.3);
  root.updateMatrixWorld(true);
  return [s, e, h] as const;
};
/** The other one: only a thigh (bar 3), upright, half a yard before him. */
const thigh = () => { const b = new Float64Array(30).fill(99); b.set([0, 1.4, 0.5, 0, 0.6, 0.5], 18); return b; };
/** How near his forearm and glove come to the middle of that leg, seen from above. */
const gap = ([, e, h]: readonly THREE.Object3D[]) => { const a = new THREE.Vector3().setFromMatrixPosition(e!.matrixWorld), b = new THREE.Vector3().setFromMatrixPosition(h!.matrixWorld); let m = 9; for (let i = 0; i <= 20; i++) m = Math.min(m, Math.hypot(a.x + (b.x - a.x) * (i / 20) * 1.33, a.z + (b.z - a.z) * (i / 20) * 1.33 - 0.5)); return m; };

describe("an arm that reaches past the runner", () => {
  it("slides along his leg on the side it is on, at any pace, and never far", () => {
    for (const fps of [30, 60, 120]) for (const x of [0.03, -0.03]) {
      const a = armFor();
      let bones = arm(x);
      for (let i = 0; i < fps / 3; i++) (bones = arm(x)), armOff(bones, thigh(), a, 1 / fps);
      expect(gap(bones)).toBeGreaterThan(0.11);
      expect(Math.sign(new THREE.Vector3().setFromMatrixPosition(bones[2].matrixWorld).x)).toBe(Math.sign(x));
      expect(a.turn.length()).toBeLessThanOrEqual(FAR + 1e-9);
    }
  });
  it("doesn't change sides as the leg comes across, and comes back when he is gone", () => {
    const a = armFor();
    let bones = arm(0.05);
    for (let i = 0; i < 30; i++) (bones = arm(0.05 - i * 0.002)), armOff(bones, thigh(), a, 1 / 60);
    expect(new THREE.Vector3().setFromMatrixPosition(bones[2].matrixWorld).x).toBeGreaterThan(0.05);
    for (let i = 0; i < 90; i++) (bones = arm(0)), armOff(bones, null, a, 1 / 60);
    expect(a.turn.length()).toBe(0);
    expect(new THREE.Vector3().setFromMatrixPosition(bones[2].matrixWorld).x).toBeCloseTo(0, 6);
  });
  it("leaves an arm alone that touches nobody", () => {
    expect(armOff(arm(0.5), thigh(), armFor(), 1 / 60)).toBe(false);
  });
  it("doesn't dodge one leg into the other, nor into his trunk", () => {
    const both = new Float64Array(30).fill(99);
    both.set([0.05, 1.35, 0.5, 0.05, 1.8, 0.5], 0); both.set([0.02, 1.35, 0.5, 0.02, 0.6, 0.5], 18); both.set([0.24, 1.35, 0.5, 0.24, 0.6, 0.5], 24);
    const a = armFor();
    let bones = arm(0.08);
    for (let i = 0; i < 30; i++) (bones = arm(0.08)), armOff(bones, both, a, 1 / 60);
    const [e, h] = [bones[1], bones[2]].map((o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)) as [THREE.Vector3, THREE.Vector3];
    for (const x of [0.02, 0.24]) for (let i = 0; i <= 20; i++) { const p = e.clone().lerp(h, (i / 20) * 1.33); if (p.y > 0.6 && p.y < 1.35) expect(Math.hypot(p.x - x, p.z - 0.5)).toBeGreaterThan(0.1); }
  });
  it("keeps the glove of one who misses on his own side of the runner, not across his far leg", () => {
    // The runner's middle half a yard before the shoulder, no leg in the way of the arm just there.
    const him = new Float64Array(30).fill(99);
    him.set([0, 1, 0.55, 0, 1.4, 0.55], 0);
    const glove = (b: readonly THREE.Object3D[]) => { const [e, h] = [b[1]!, b[2]!].map((o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)) as [THREE.Vector3, THREE.Vector3]; return h.clone().addScaledVector(h.clone().sub(e).normalize(), 0.1); };
    const a = armFor();
    let bones = arm(0.3);
    for (let i = 0; i < 30; i++) (bones = arm(0.3)), armOff(bones, him, a, 1 / 60);
    const g = glove(bones), d = Math.hypot(0.3, 0.55);
    if (Math.hypot(g.x, g.z - 0.55) < 0.6 && g.y > 0.45) expect((g.x * 0.3 + (g.z - 0.55) * -0.55) / d).toBeGreaterThan(0.25);
  });
});
