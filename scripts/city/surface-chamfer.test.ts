import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rounded } from "./surface";

describe("a block with its edges cut", () => {
  it("has 44 triangles, all facing out, inside the block's own size", () => {
    const g = rounded(2, 1, 0.6, 0.07), p = g.getAttribute("position"), n = g.getAttribute("normal");
    expect(p.count / 3).toBe(44);
    for (let i = 0; i < p.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k));
      const face = b!.clone().sub(a!).cross(c!.clone().sub(a!));
      expect(face.dot(a!.clone().add(b!).add(c!))).toBeGreaterThan(0);
      for (let k = 0; k < 3; k++) expect(face.dot(new THREE.Vector3().fromBufferAttribute(n, i + k))).toBeGreaterThan(0);
    }
    g.computeBoundingBox();
    expect(g.boundingBox!.max.toArray()).toEqual([1, 0.5, 0.3].map((v) => expect.closeTo(v, 5)));
  });
});
