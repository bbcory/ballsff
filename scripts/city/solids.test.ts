import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Ground2, standing } from "./solids";

const area = { x0: -10, x1: 10, z0: -10, z1: 10 };
const made = (mesh: THREE.Object3D) => {
  const g = new Ground2(area);
  standing(mesh, g);
  return g.boxes();
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial());
  m.position.set(x, y, z);
  return m;
};

describe("barriers from the things themselves", () => {
  it("a bench is one box its own size", () => {
    const [b, ...more] = made(box(4, 2, 1, 2, 1, 3));
    expect(more).toEqual([]);
    expect(b!.x0).toBeLessThanOrEqual(0);
    expect(b!.x0).toBeGreaterThan(-0.6);
    expect(b!.x1).toBeLessThan(4.6);
    expect(b!.z1).toBeLessThan(4.1);
  });
  it("a kerb is stepped over and an awning walked under", () => {
    expect(made(box(4, 0.5, 4, 0, 0.25, 0))).toEqual([]);
    expect(made(box(4, 1, 4, 0, 9, 0))).toEqual([]);
  });
  it("a thin wall blocks along its whole length", () => {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), new THREE.MeshBasicMaterial());
    wall.position.set(0, 5, 0);
    const b = made(wall);
    expect(Math.min(...b.map((q) => q.x0))).toBeLessThanOrEqual(-4);
    expect(Math.max(...b.map((q) => q.x1))).toBeGreaterThanOrEqual(4);
  });
  it("a shadow on the ground is nothing", () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }));
    m.position.y = 2;
    expect(made(m)).toEqual([]);
  });
});
