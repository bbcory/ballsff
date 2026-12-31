import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAP_FOOT, CROWN, capPieces } from "./cap";

describe("the street people's cap", () => {
  const boxes = capPieces().map((p) => new THREE.Box3().setFromBufferAttribute(p.g.getAttribute("position") as THREE.BufferAttribute));
  const [crown, , , peak] = boxes as [THREE.Box3, THREE.Box3, THREE.Box3, THREE.Box3];
  it("sits above the brows and eyes", () => {
    expect(crown.min.y).toBeGreaterThanOrEqual(CAP_FOOT - 1e-6);
    expect(peak.min.y).toBeGreaterThan(0.12);
  });
  it("has its peak joined to the crown, not floating", () => {
    expect(peak.min.z).toBeLessThan(CROWN.z - 0.05);
    expect(peak.max.z).toBeGreaterThan(CROWN.z + 0.3);
    for (const b of boxes) expect(b.intersectsBox(crown)).toBe(true);
  });
});
