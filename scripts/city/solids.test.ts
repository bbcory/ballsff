import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Ground2, standing } from "./solids";
import { BODY, BOUNDS, free, HOOP, NEWS, press, pressing, STICK, walk, type Ground } from "./walk-map";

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

describe("the newsstand and the hoop's pole on Coral Street", () => {
  // The kiosk, its shelf, the pole, the rail to the tram and the court's fence, as the street builds them, onto the ground.
  const things = new THREE.Group();
  const from = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => things.add(box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  from(NEWS.x0, NEWS.x1, 0.5, 7.8, NEWS.z0, NEWS.z1);
  from(NEWS.x0 + 0.3, NEWS.x1 - 0.3, 3.3, 3.5, NEWS.z1, NEWS.z1 + NEWS.shelf);
  from(-7, NEWS.x0, 1.5, 3.3, -72.9, -72.7);
  from(25.9, 26.1, 0.5, 6.5, -66, -34);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(HOOP.r, HOOP.r, 11.6, 8), new THREE.MeshBasicMaterial());
  pole.position.set(HOOP.x, 5.8, HOOP.z - HOOP.pole);
  things.add(pole);
  const g = new Ground2({ x0: BOUNDS.x0 - 4, x1: BOUNDS.x1 + 4, z0: BOUNDS.z0 - 4, z1: BOUNDS.z1 + 4 });
  standing(things, g);
  const ground: Ground = { bounds: BOUNDS, boxes: g.boxes(), posts: [] };
  const push = (x: number, z: number, heading: number, secs: number) => {
    const k = pressing();
    let legs = 0;
    for (let i = 0; i < secs * 60; i++) [x, z, legs] = press(k, x, z, heading, STICK.run, 1 / 60, (a, b, dx, dz, keep) => walk(a, b, dx, dz, [], keep, ground));
    return { x, z, legs };
  };
  it("leaves a gap a body gets through between them", () => {
    let through = false;
    for (let x = HOOP.x; x < NEWS.x0 + 1; x += 0.1) through ||= free(x, (HOOP.z - HOOP.pole + NEWS.z1 + NEWS.shelf) / 2, [], ground);
    expect(through).toBe(true);
    expect(Math.hypot(NEWS.x0 - HOOP.x - HOOP.r, NEWS.z1 + NEWS.shelf - (HOOP.z - HOOP.pole - HOOP.r))).toBeGreaterThan(2 * BODY + 0.8);
  });
  it("lets him run out of the corner by the rail, round the kiosk or past the pole", () => {
    // (The walk that was caught there: along the rail, then up at a slant with a heading of 1.2.)
    const a = push(20.5, -71.4, 1.2, 3);
    expect(a.x).toBeGreaterThan(23.5);
    expect(a.z).toBeGreaterThan(NEWS.z1 + NEWS.shelf);
    for (const way of [0.35, 0.6, 0.9, 1.2]) expect(push(20.5, -71.4, way, 3).z, String(way)).toBeGreaterThan(NEWS.z1 + NEWS.shelf);
    expect(push(24, -66, Math.PI + 0.9, 3).x).toBeLessThan(19);
  });
  it("takes him round the kiosk when he runs at its side, to stand in front of the court's fence", () => {
    const a = push(20.5, -70.5, Math.PI / 2, 2);
    expect(free(a.x, a.z, [], ground)).toBe(true);
    expect(a.z).toBeGreaterThan(NEWS.z1 + NEWS.shelf);
    expect(a.legs).toBe(0);
  });
});
