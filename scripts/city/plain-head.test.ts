/** City · the plain ones' head: cheap enough, sixteen of them. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { FACES, plainHead } from "./plain-head";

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
