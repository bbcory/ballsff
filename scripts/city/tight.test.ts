import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { tight } from "./tight";

describe("the same shapes in less memory", () => {
  it("draws the very same triangles, from fewer corners", async () => {
    const g = new THREE.SphereGeometry(1, 40, 30).toNonIndexed(), was = Array.from(g.getAttribute("position").array), n = g.getAttribute("position").count;
    g.setAttribute("aThing", new THREE.BufferAttribute(new Uint16Array(n).fill(7), 1));
    await tight(g);
    const ix = g.index!, p = g.getAttribute("position");
    expect(ix.count).toBe(n);
    expect(p.count).toBeLessThan(n / 3);
    expect(Array.from({ length: n }, (_, i) => [p.getX(ix.getX(i)), p.getY(ix.getX(i)), p.getZ(ix.getX(i))]).flat()).toEqual(was);
    expect(g.getAttribute("aThing").getX(ix.getX(n - 1))).toBe(7);
  });
  it("keeps the light's color, in half the bits", async () => {
    const g = new THREE.SphereGeometry(1, 40, 30).toNonIndexed(), n = g.getAttribute("position").count;
    g.setAttribute("aNight", new THREE.BufferAttribute(new Float32Array(n * 3).fill(3.7), 3));
    await tight(g);
    const a = g.getAttribute("aNight");
    expect([a.getX(5), a.getY(5), a.getZ(5)].every((v) => Math.abs(v - 3.7) < 0.01)).toBe(true);
  });
  it("keeps corners apart that differ in their light", async () => {
    const g = new THREE.PlaneGeometry(1, 1, 40, 40).toNonIndexed(), n = g.getAttribute("position").count;
    g.setAttribute("aDay", new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => i), 3));
    await tight(g);
    expect(g.index).toBeNull();
  });
});
