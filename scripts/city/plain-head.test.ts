/** City · the plain ones' head: cheap enough, sixteen of them. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { POSES, shape } from "../../src/components/park/courts/people";
import { FACES, letOut, plainHead } from "./plain-head";

const head = (n: number, cut?: "short" | "full") => plainHead({ skin: new THREE.Color("#8a5a3c"), hair: new THREE.Color("#221a14"), age: 60, stern: false, cut, n });
const tris = (p: ReturnType<typeof plainHead>) => p.reduce((t, x) => t + (x.g.index ? x.g.index.count : x.g.getAttribute("position").count) / 3, 0);

describe("the plain ones' head", () => {
  it("every one of the sixteen stays under a thousand triangles (only the near ones wear it)", () => {
    expect(Math.max(...FACES.map((_, n) => tris(head(n, "short"))))).toBeLessThan(1000);
  });
  it("has hair only where no hat covers it", () => {
    expect(head(3).some((p) => p.hair)).toBe(false);
    expect(head(3, "short").some((p) => p.hair)).toBe(true);
  });
});

describe("the courts' cap on one of these heads", () => {
  it("goes round it, forwards and backwards", () => {
    const pose = POSES["pocket"]!, hy = 4.72 - pose.drop + 1.02, hz = pose.lean + 0.06;
    for (const head of ["cap", "back"] as const) {
      const g = shape(pose, head, true, false), P = g.getAttribute("position"), K = g.getAttribute("aPart");
      let top = 0, side = 0;
      for (let i = 0; i < P.count; i++) {
        if (K.getX(i) !== 7 || P.getY(i) < hy - 0.3) continue;
        const [x, y] = letOut(P.getX(i), P.getY(i) - hy, P.getZ(i) - hz);
        (top = Math.max(top, y)), (side = Math.max(side, x));
      }
      let crown = 0, wide = 0;
      for (const piece of plainHead({ skin: new THREE.Color("#aa8866"), hair: new THREE.Color("#111111"), age: 66, stern: false, hat: true, cut: undefined, n: 3 })) {
        const q = piece.g.getAttribute("position");
        for (let i = 0; i < q.count; i++) (crown = Math.max(crown, q.getY(i))), (wide = Math.max(wide, q.getX(i)));
      }
      expect(top).toBeGreaterThan(crown);
      expect(side).toBeGreaterThan(wide);
    }
  });
});
