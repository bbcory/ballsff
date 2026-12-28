/** City · the plain ones' head: cheap enough, and no brows through a hat. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { plainHead } from "./plain-head";

const tris = (hat: boolean) =>
  plainHead({ skin: new THREE.Color("#8a5a3c"), hair: new THREE.Color("#221a14"), age: 40, stern: false, hat, n: 3 }).reduce((n, p) => n + (p.g.index ? p.g.index.count : p.g.getAttribute("position").count) / 3, 0);

describe("the plain ones' head", () => {
  it("is under 600 triangles", () => expect(tris(false)).toBeLessThan(600));
  it("has no brows under a hat", () => expect(tris(true)).toBeLessThan(tris(false)));
});
