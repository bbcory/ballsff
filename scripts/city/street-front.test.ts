import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { FIELD_GROUND } from "./football-map";
import { PLAYS, along, longOf } from "./catch-plays";
import { GYM_ST, HOOPS_ST } from "./hoops-walk";
import { Ground2, standing } from "./solids";
import { RACK } from "./street-ball";
import { FRONT_WHO, footOf, FRONT, streetFront, type Street } from "./street-front";
import { free as freeOn, walk as walkOn, type Ground, type Post } from "./walk-map";

/** The street as written down, with the new things' own shapes standing on it as the page finds them (solids.ts). */
async function laid(street: Street) {
  const root = new THREE.Group();
  const skin = new THREE.MeshBasicMaterial();
  let triangles = 0;
  await streetFront({
    T: { add: (g, _c, m) => {
      const mesh = new THREE.Mesh(g, skin);
      if (m) mesh.applyMatrix4(m);
      root.add(mesh);
      triangles += (g.index ? g.index.count : g.attributes["position"]!.count) / 3;
    } },
    block: () => undefined,
  }, street);
  const ground = new Ground2({ x0: -40, x1: 40, z0: -80, z1: 40 });
  standing(root, ground);
  const was: Ground = street === "field" ? FIELD_GROUND : street === "gym" ? GYM_ST : HOOPS_ST;
  return { was, now: { ...was, boxes: [...was.boxes, ...ground.boxes()] } as Ground, triangles };
}
const people = (street: Street): Post[] => FRONT_WHO[street].map(([name, x, , z]) => ({ name, x, z, r: 0.9 }));
/** Every half foot one can get to from where one comes in. */
function reached(g: Ground, more: readonly Post[] = []) {
  const seen = new Set<string>(), left: [number, number][] = [[0, 28]];
  while (left.length) {
    const [x, z] = left.pop()!;
    const key = `${x},${z}`;
    if (seen.has(key) || x < -24 || x > 26 || z < -75 || z > 34 || !freeOn(x, z, more, g)) continue;
    seen.add(key);
    left.push([x + 0.5, z], [x - 0.5, z], [x, z + 0.5], [x, z - 0.5]);
  }
  return seen;
}
/** Those who walk near the front: where from, which way, how far. */
const WALKS: Record<Street, [number, number, number, number][]> = {
  hoops: [[-9.5, -30, Math.PI + 0.15, 24], [18.4, -72, 0.1, 24]],
  gym: [[6.4, -22, Math.PI - 0.3, 24], [19, -66, 0.3, 24], [-6.4, -58, 0.3, 24]],
  field: [[-17, -20, Math.PI, 38], [18.4, -30, Math.PI, 38]],
};

describe.each(["hoops", "gym", "field"] as const)("the new things on %s", (street) => {
  it("leave every place one could get to before, but where they stand", async () => {
    const { was, now } = await laid(street);
    const before = reached(was), after = reached(now, people(street));
    const lost = [...before].filter((key) => {
      if (after.has(key)) return false;
      const [x, z] = key.split(",").map(Number) as [number, number];
      // (Right by a thing or a body is that thing's own ground. Farther from all of them it is a pocket one can't get into.)
      const by = FRONT[street].some((t) => {
        const f = footOf(t);
        return x > f.x0 - 1.6 && x < f.x1 + 1.6 && z > f.z0 - 1.6 && z < f.z1 + 1.6;
      });
      return !by && !people(street).some((p) => Math.hypot(p.x - x, p.z - z) < 2.5);
    });
    expect(lost).toEqual([]);
  });
  it("hold nobody who pushes straight down the street from where they came in", async () => {
    const { now } = await laid(street);
    for (let x0 = -11; x0 <= 11; x0 += 1) {
      let [x, z] = [x0, 28];
      const keep = { side: 0 };
      for (let i = 0; i < 400 && z > -28; i++) [x, z] = walkOn(x, z, 0, -0.45, people(street), keep, now);
      expect([x0, z < -28]).toEqual([x0, true]);
    }
  });
  it("stand clear of where one comes in and of those who walk", async () => {
    const { was, now } = await laid(street);
    for (let x = -11; x <= 11; x++) for (let z = 22; z <= 32; z += 2) expect(freeOn(x, z, people(street), now)).toBe(true);
    for (const [x, z, turn, far] of WALKS[street]) for (let d = 0; d <= far; d += 0.5) {
      const [px, pz] = [x + Math.sin(turn) * d, z + Math.cos(turn) * d];
      // (Where the street itself already held them, nothing new is in question.)
      if (freeOn(px, pz, [], was)) expect([px.toFixed(1), pz.toFixed(1), freeOn(px, pz, people(street), now)]).toEqual([px.toFixed(1), pz.toFixed(1), true]);
    }
  });
  it("cost little", async () => {
    expect((await laid(street)).triangles).toBeLessThan(12000);
  });
});
describe("what is played on the street", () => {
  it("the kid's plays and the ball's place stay open", async () => {
    const field = (await laid("field")).now;
    for (const p of PLAYS) for (let d = 0; d <= longOf(p); d++) {
      const [x, z] = along(p, d);
      expect(freeOn(x, z, people("field"), field)).toBe(true);
    }
    expect(freeOn(RACK[0], RACK[2], people("hoops"), (await laid("hoops")).now)).toBe(true);
  });
});
