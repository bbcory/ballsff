/** Pushing at what stands on Coral Street's pavement: he slides along it and out, whoever is walking there. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { he } from "./notice";
import { Ground2, standing } from "./solids";
import { Strollers, touching } from "./strollers";
import { BOUNDS, BOXES, free, HOOP, NEWS, POSTS, press, pressing, SKATER, STICK, walk, type Ground } from "./walk-map";

// The kiosk's rail and the hoop's pole as the street builds them (the stand itself is in BOXES).
const things = new THREE.Group();
const rail = new THREE.Mesh(new THREE.BoxGeometry(30.5, 1.8, 0.2));
rail.position.set((-7 + NEWS.x0) / 2, 2.4, -72.8);
const pole = new THREE.Mesh(new THREE.CylinderGeometry(HOOP.r, HOOP.r, 11.6, 8));
pole.position.set(HOOP.x, 5.8, HOOP.z - HOOP.pole);
things.add(rail, pole);
const solid = new Ground2({ x0: BOUNDS.x0 - 4, x1: BOUNDS.x1 + 4, z0: BOUNDS.z0 - 4, z1: BOUNDS.z1 + 4 });
standing(things, solid);
const ground: Ground = { bounds: BOUNDS, boxes: [...BOXES, ...solid.boxes()], posts: POSTS };

/** Pushes one way from a place until he is past (`out`), with the skater on his line: the longest he stood still on the way, and where he got to. */
function push(x: number, z: number, heading: number, out: (x: number, z: number) => boolean, secs = 5) {
  const goers = new Strollers((a, b) => free(a, b, [], ground));
  const [, sx, sz, turn] = SKATER;
  goers.add({ figs: { walker: () => undefined }, i: 0, x: sx, z: sz, turn, far: 24, stride: 4.6, pace: 4.4, off: 0 });
  const k = pressing();
  let [still, longest, done] = [0, 0, false];
  for (let i = 0; i < secs * 60 && !done; i++) {
    Object.assign(he, { x, z, y: 0, vx: 0, vz: 0, on: true });
    goers.step(i / 60);
    const all = goers.at().map(([a, b]) => ({ name: "a walker", x: a, z: b, r: 0.9 })).filter((w) => !touching(w, { x, z }));
    const [nx, nz] = press(k, x, z, heading, STICK.run, 1 / 60, (a, b, dx, dz, keep) => walk(a, b, dx, dz, all, keep, ground));
    still = Math.hypot(nx - x, nz - z) < 0.02 ? still + 1 / 60 : 0;
    longest = Math.max(longest, still);
    [x, z, done] = [nx, nz, out(nx, nz)];
  }
  he.on = false;
  return { longest, done, x, z };
}

describe("nothing on the pavement traps him", () => {
  const past = NEWS.z1 + NEWS.shelf + 0.5;
  it("from the crossing into the newsstand, five ways, he is round it and out", () => {
    for (const way of [0.9, 1.2, Math.PI / 2, 1.9, 2.2]) {
      const a = push(18, -71.3, way, (_x, z) => z > past);
      expect(a.done, String(way)).toBe(true);
      expect(a.longest, String(way)).toBeLessThanOrEqual(0.5);
    }
  });
  it("leaves more than 1.2 m beside the stand, past the skater's line and the hoop's pole", () => {
    expect(NEWS.x0 - (SKATER[1] + 0.9)).toBeGreaterThan(3.94);
  });
});
