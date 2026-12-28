import { describe, expect, it } from "vitest";
import { atGate, atRing, BODY, goesInLot, LOT_AT, LOT_OUT, BOXES, CARS, FIELD_GROUND, FIELD_ST, groundAt, lineAt, POSTS, RAMP, RING, toRing, SEAT } from "./football-map";
import { backOf, camOf } from "./you-walk";
import { CAM, free, walk } from "./walk-map";

/** Walks from a to b as a thumb would: always straight at it. */
function goesTo(x: number, z: number, tx: number, tz: number, most = 60): [number, number] {
  const keep = { side: 0 };
  for (let i = 0; i < most * 60 && Math.hypot(tx - x, tz - z) > 1; i++) {
    const d = Math.hypot(tx - x, tz - z), p = 9.5 / 60;
    [x, z] = walk(x, z, ((tx - x) / d) * p, ((tz - z) / d) * p, [], keep, FIELD_GROUND);
  }
  return [x, z];
}
describe("Field Street, from the goal posts to the Lot", () => {
  it("lets him walk through the posts and to the ring at the Lot's gate, and never into anything", () => {
    const [x, z] = goesTo(0, 20, RING.x, RING.z);
    expect(atRing(x, z)).toBe(true);
    expect(free(RING.x, RING.z, [], FIELD_GROUND)).toBe(true);
  });
  it("lets him in among the cars and out again, from everywhere on the pavement", () => {
    for (const z of [-36, -60, -80]) {
      const [x1, z1] = goesTo(-18, z, -54, -62);
      expect(Math.hypot(x1 + 54, z1 + 62)).toBeLessThan(2);
      const [x2, z2] = goesTo(x1, z1, 0, -62);
      expect(Math.hypot(x2, z2 + 62)).toBeLessThan(2);
    }
  });
  it("holds him at the walls, the fence and the end of the street, wherever he pushes", () => {
    for (let a = 0; a < 12; a++) {
      let [x, z] = [0, -100];
      const keep = { side: 0 };
      for (let i = 0; i < 1500; i++) {
        [x, z] = walk(x, z, Math.sin(a * 0.524) * 0.158, Math.cos(a * 0.524) * 0.158, [], keep, FIELD_GROUND);
        expect(free(x, z, [], FIELD_GROUND)).toBe(true);
      }
      expect(z).toBeGreaterThanOrEqual(FIELD_ST.z0 + BODY - 0.01);
    }
  });
  it("has nothing standing in anything else, and nobody's car on the pavement", () => {
    for (const p of POSTS) for (const b of BOXES) expect(p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1, `${p.name} in ${b.name}`).toBe(false);
    for (const c of CARS) expect(c.x + 7.7).toBeLessThan(-24);
  });
  it("keeps the camera out of walls and cars and him in it, wherever he may stand", () => {
    for (let x = -76; x < 260; x += 3.1)
      for (let z = -256; z < 25; z += 3.7) {
        if (!free(x, z, [], FIELD_GROUND)) continue;
        for (const off of [0, -0.6, 0.6]) {
          const yaw = lineAt(x, z) + off;
          const back = backOf(x, z, yaw, SEAT), [cx, , cz] = camOf(x, 0, z, yaw, 0, back, SEAT).from;
          expect(back).toBeLessThanOrEqual(CAM.back);
          if (back > 7.5) for (const b of BOXES) if (/houses|wall|car|the Lot/.test(b.name)) expect(cx > b.x0 && cx < b.x1 && cz > b.z0 && cz < b.z1, `${b.name} at ${x.toFixed(0)},${z.toFixed(0)}`).toBe(false);
        }
      }
  });
  it("goes round the corner down Ramp Street to the rail by the sea", () => {
    let [x, z] = [0, -150];
    const keep = { side: 0 };
    for (const [tx, tz] of [[0, -232], [40, -236], [250, -236]] as const)
      for (let i = 0; i < 60 * 40 && Math.hypot(tx - x, tz - z) > 2; i++) {
        const d = Math.hypot(tx - x, tz - z), p = 17 / 60;
        [x, z] = walk(x, z, ((tx - x) / d) * p, ((tz - z) / d) * p, [], keep, FIELD_GROUND);
      }
    expect(x).toBeGreaterThan(245);
    expect(x).toBeLessThan(RAMP.x1);
  });
  it("steps up a kerb and says which way the ring is", () => {
    expect([groundAt(0), groundAt(14), groundAt(-50), groundAt(14, -236), groundAt(120, -236), groundAt(120, -218), groundAt(-14, -236)]).toEqual([0, 0.5, 0.5, 0, 0, 0.5, 0.5]);
    expect(toRing(0, -20, Math.PI)).toBeGreaterThan(0);
    expect(Math.abs(toRing(RING.x, 0, Math.PI))).toBeLessThan(0.01);
  });
});

describe("the Lot's gate", () => {
  const z = (LOT_AT.gate[0] + LOT_AT.gate[1]) / 2;
  it("lets him in only walking at it", () => {
    expect(goesInLot(LOT_AT.fence - 1, z, Math.PI / 2, true)).toBe(true);
    expect(goesInLot(LOT_AT.fence + 2, z, Math.PI / 2, true)).toBe(true);
    expect(goesInLot(LOT_AT.fence - 1, z, Math.PI, true)).toBe(false);
    expect(goesInLot(LOT_AT.fence - 1, z, Math.PI / 2, false)).toBe(false);
    expect(goesInLot(LOT_AT.fence - 8, z, Math.PI / 2, true)).toBe(false);
    expect(goesInLot(LOT_AT.fence - 1, z + 20, Math.PI / 2, true)).toBe(false);
  });
  it("sets him out before it, offered again but not walking in", () => {
    expect(atGate(LOT_OUT.x, LOT_OUT.z)).toBe(true);
    expect(free(LOT_OUT.x, LOT_OUT.z, [], FIELD_GROUND)).toBe(true);
    expect(goesInLot(LOT_OUT.x, LOT_OUT.z, LOT_OUT.heading, true)).toBe(false);
  });
});
