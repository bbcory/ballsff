/** Pushed into any corner of the four streets he is carried out of it: every stand, shelter, board and bench, five ways into each side. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { FIELD_GROUND } from "./football-map";
import { GYM_ST, HOOPS_ST, walksOn } from "./hoops-walk";
import { he } from "./notice";
import { Ground2, standing } from "./solids";
import { Strollers, touching } from "./strollers";
import { BODY, BOUNDS, BOXES, free, HOOP, NEWS, POSTS, press, pressing, SKATER, STICK, walk, wayOut, type Box2, type Ground, type Post } from "./walk-map";

// The kiosk's rail and the hoop's pole as the street builds them (the stand itself is in BOXES).
const things = new THREE.Group();
const rail = new THREE.Mesh(new THREE.BoxGeometry(30.5, 1.8, 0.2));
rail.position.set((-7 + NEWS.x0) / 2, 2.4, -72.8);
const pole = new THREE.Mesh(new THREE.CylinderGeometry(HOOP.r, HOOP.r, 11.6, 8));
pole.position.set(HOOP.x, 5.8, HOOP.z - HOOP.pole);
things.add(rail, pole);
const solid = new Ground2({ x0: BOUNDS.x0 - 4, x1: BOUNDS.x1 + 4, z0: BOUNDS.z0 - 4, z1: BOUNDS.z1 + 4 });
standing(things, solid);
const coral: Ground = { bounds: BOUNDS, boxes: [...BOXES, ...solid.boxes()], posts: POSTS };

type Street = { name: string; boxes: readonly Box2[]; free: (x: number, z: number) => boolean; walk: (x: number, z: number, dx: number, dz: number, more: readonly Post[], keep: { side: number; clear?: number }) => [number, number] };
const on = (name: string, g: Ground, boxes: readonly Box2[] = g.boxes): Street => ({ name, boxes, free: (x, z) => free(x, z, [], g), walk: (x, z, dx, dz, more, keep) => walk(x, z, dx, dz, more, keep, g) });
const STREETS: Street[] = [
  on("Coral", coral, BOXES),
  { name: "Hoops", boxes: HOOPS_ST.boxes, ...walksOn(HOOPS_ST) },
  { name: "Gym", boxes: GYM_ST.boxes, ...walksOn(GYM_ST) },
  on("Field", FIELD_GROUND),
];

/** Pushes one way for some seconds: the longest he stood still, where he got to, and how far his feet ever went in one picture. */
function push(s: Street, x: number, z: number, heading: number, secs: number, more: () => readonly Post[] = () => []) {
  const k = pressing();
  let [still, longest, most] = [0, 0, 0];
  for (let i = 0; i < secs * 60; i++) {
    const all = more().filter((w) => !touching(w, { x, z }));
    const [nx, nz] = press(k, x, z, heading, STICK.run, 1 / 60, (a, b, dx, dz, keep) => s.walk(a, b, dx, dz, all, keep));
    const moved = Math.hypot(nx - x, nz - z);
    still = moved < 0.02 ? still + 1 / 60 : 0;
    [longest, most, x, z] = [Math.max(longest, still), Math.max(most, moved), nx, nz];
    expect(s.free(x, z)).toBe(true);
  }
  return { longest, most, still, x, z };
}

describe("no corner holds him", () => {
  it("at every stand, shelter, board and bench, five ways into each side", () => {
    const held: string[] = [];
    let tried = 0;
    for (const s of STREETS)
      for (const b of s.boxes)
        // (Each side: from two feet off it, at its middle and near both ends.)
        for (const [face, nx, nz] of [[Math.PI / 2, -1, 0], [-Math.PI / 2, 1, 0], [0, 0, -1], [Math.PI, 0, 1]] as const)
          for (const at of [0.1, 0.5, 0.9]) {
            const x = nx ? (nx < 0 ? b.x0 : b.x1) + nx * (BODY + 2) : b.x0 + (b.x1 - b.x0) * at;
            const z = nz ? (nz < 0 ? b.z0 : b.z1) + nz * (BODY + 2) : b.z0 + (b.z1 - b.z0) * at;
            if (!s.free(x, z)) continue;
            for (const turn of [-0.6, -0.3, 0, 0.3, 0.6]) {
              tried++;
              const way = face + turn, a = push(s, x, z, way, 4);
              expect(a.most).toBeLessThan(0.45);
              if (a.still <= 0.5) continue;
              // Standing at the end, it must be that no spot within reach takes this push any further (a wall, or the very end of a street).
              const [hx, hz] = [Math.sin(way), Math.cos(way)];
              if (turn !== 0 && wayOut((p, q, dx, dz, keep) => s.walk(p, q, dx, dz, [], keep), a.x, a.z, hx, hz)) held.push(`${s.name} · ${b.name} · side ${face.toFixed(1)} at ${at} turn ${turn}: (${a.x.toFixed(2)}, ${a.z.toFixed(2)})`);
            }
          }
    console.log("tried", tried, "held", held.length);
    expect(held).toEqual([]);
  }, 120_000);
  it("gets from the crossing round the newsstand with the skater out, in half a second", () => {
    for (const way of [0.9, 1.2, Math.PI / 2, 1.9, 2.2]) {
      const goers = new Strollers((a, b) => free(a, b, [], coral));
      const [, sx, sz, turn] = SKATER;
      goers.add({ figs: { walker: () => undefined }, i: 0, x: sx, z: sz, turn, far: 24, stride: 4.6, pace: 4.4, off: 0 });
      let [i, x, z] = [0, 18, -71.3];
      const a = push(STREETS[0]!, x, z, way, 5, () => (Object.assign(he, { x, z, y: 0, vx: 0, vz: 0, on: true }), goers.step(i++ / 60), goers.at().map(([p, q]) => ({ name: "a walker", x: p, z: q, r: 0.9 }))));
      he.on = false;
      // (At the court's fence behind the stand he may stand: that is a wall.)
      expect(a.z, String(way)).toBeGreaterThan(NEWS.z1 + NEWS.shelf);
    }
  });
  it("let go of on the way out of a corner, he stays where he is", () => {
    const k = pressing(), step = (a: number, b: number, dx: number, dz: number, keep: { side: number; clear?: number }) => STREETS[0]!.walk(a, b, dx, dz, [], keep);
    let [x, z] = [22.3, -71.39];
    for (let i = 0; i < 120 && !k.out; i++) [x, z] = press(k, x, z, 1.9, STICK.run, 1 / 60, step);
    expect(k.out).toBeDefined();
    const [a, b, legs] = press(k, x, z, 1.9, 0, 1 / 60, step);
    expect([a, b, k.out]).toEqual([x, z, undefined]);
    expect(legs).toBeLessThan(STICK.run);
  });
  it("leaves more than 1.2 m beside the stand, past the skater's line and the hoop's pole", () => {
    expect(NEWS.x0 - (SKATER[1] + 0.9)).toBeGreaterThan(3.94);
  });
});
