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
    for (let i = 0; i < 30; i++) (bones = arm(0.05 - i * 0.004)), armOff(bones, thigh(), a, 1 / 60);
    expect(new THREE.Vector3().setFromMatrixPosition(bones[2].matrixWorld).x).toBeGreaterThan(0.05);
    for (let i = 0; i < 90; i++) (bones = arm(0)), armOff(bones, null, a, 1 / 60);
    expect(a.turn.length()).toBe(0);
    expect(new THREE.Vector3().setFromMatrixPosition(bones[2].matrixWorld).x).toBeCloseTo(0, 6);
  });
  it("leaves an arm alone that touches nobody", () => {
    expect(armOff(arm(0.5), thigh(), armFor(), 1 / 60)).toBe(false);
  });
});
