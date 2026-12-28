import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { folded, pleats, uplit } from "./pleats";

describe("a bowl folded like a fan", () => {
  const g = pleats({ x: 0, z: -560, flat: 0.62 }, -1.3, 1.3, 22, [52, 83], [189, 194], 11), n = g.getAttribute("normal");
  it("has a side to the sun and a side away from it in every fold, all facing the street, for a hundred triangles", () => {
    expect(g.getAttribute("position").count / 3).toBe(88);
    const sunny = folded(new THREE.Color(1, 1, 1), new THREE.Color(0, 0, 0)), out = new THREE.Color(), p = new THREE.Vector3(0, 80, 0), seen: number[] = [];
    for (let i = 0; i < n.count; i += 6) {
      const v = new THREE.Vector3().fromBufferAttribute(n, i);
      sunny(p, v, out);
      seen.push(out.r);
    }
    // (In the middle, where one looks straight at it, light and dark take turns.)
    for (let i = 18; i < 26; i++) expect(Math.abs(seen[i]! - seen[i + 1]!)).toBeGreaterThan(0.5);
  });
  it("is brightest at its foot after dark", () => {
    const lit = uplit(new THREE.Color(1, 1, 1), 50, 34), [a, b, up] = [new THREE.Color(), new THREE.Color(), new THREE.Vector3(1, 0, 0)];
    lit(new THREE.Vector3(0, 52, 0), up, a), lit(new THREE.Vector3(0, 83, 0), up, b);
    expect(a.r).toBeGreaterThan(b.r * 2);
  });
});
