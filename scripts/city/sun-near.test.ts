import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { landing } from "./sun";

/** A deterministic scatter of triangles over a street. */
const street = (n: number) => {
  let s = 7;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647, pos: number[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [next() * 200 - 100, next() * 40, next() * 400 - 200], size = i % 9 ? 3 : 60;
    for (let k = 0; k < 3; k++) pos.push(x + (next() - 0.5) * size, y + (next() - 0.5) * size, z + (next() - 0.5) * size);
  }
  return pos;
};
const L = new THREE.Vector3(0.6, 0.7, -0.5).normalize(), right = new THREE.Vector3(0, 1, 0).cross(L).normalize(), up = new THREE.Vector3().crossVectors(L, right).normalize();

describe("what throws its shadow into the fine picture round him", () => {
  it("never leaves out a triangle that lands in it, and leaves out most of the street", () => {
    const pos = street(4000), out = new Uint32Array(pos.length / 3), n = landing(pos, right, up, 3, 8, 15, 12, out), kept = new Set(Array.from(out.slice(0, n), (i) => Math.floor(i / 3)));
    const v = new THREE.Vector3();
    for (let t = 0; t < 4000; t++) {
      // (Any spot of it inside the picture, tried on a grid over the triangle.)
      let hit = false;
      for (let i = 0; i <= 12 && !hit; i++) for (let j = 0; i + j <= 12 && !hit; j++) {
        const w = [i / 12, j / 12, 1 - i / 12 - j / 12];
        v.set(0, 0, 0);
        w.forEach((k, c) => void ((v.x += k * pos[t * 9 + c * 3]!), (v.y += k * pos[t * 9 + c * 3 + 1]!), (v.z += k * pos[t * 9 + c * 3 + 2]!)));
        hit = Math.abs(v.dot(right) - 3) < 15 && Math.abs(v.dot(up) - 8) < 12;
      }
      if (hit) expect(kept.has(t)).toBe(true);
    }
    expect(n % 3).toBe(0);
    expect(kept.size).toBeGreaterThan(20);
    expect(kept.size).toBeLessThan(1000);
  });
  it("a wall right across it counts, though none of its corners is inside", () => {
    const a = right.clone().multiplyScalar(-200), b = right.clone().multiplyScalar(200), c = up.clone().multiplyScalar(200), out = new Uint32Array(3);
    expect(landing([...a.toArray(), ...b.toArray(), ...c.toArray()], right, up, 0, 0, 10, 10, out)).toBe(3);
  });
});
