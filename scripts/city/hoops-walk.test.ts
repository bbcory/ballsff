import { describe, expect, it } from "vitest";
import { HOOPS_ST, walksOn } from "./hoops-walk";

const map = walksOn(HOOPS_ST);
/** Straight at a place, a tenth of a second at a time. */
function toward(from: [number, number], to: [number, number], seconds: number) {
  let [x, z] = from;
  const keep = { side: 0 };
  for (let t = 0; t < seconds; t += 0.05) {
    const d = Math.hypot(to[0] - x, to[1] - z);
    if (d < 1) break;
    [x, z] = map.walk(x, z, ((to[0] - x) / d) * 0.475, ((to[1] - z) / d) * 0.475, [], keep);
  }
  return [x, z] as const;
}
const door = HOOPS_ST.doors[0]!;
describe("Hoops Street on foot", () => {
  it("from the gate, from every side of it, one gets to the Cage's door", () => {
    for (const x of [-21, -9, 0, 9, 21]) {
      const [ex, ez] = toward([x, 20], [door.x, door.z], 40);
      expect(map.door(ex, ez)?.id).toBe("cage");
    }
  });
  it("and back out from it", () => {
    const [x, z] = toward([door.x - 1, door.z], [0, 20], 40);
    expect(Math.hypot(x, z - 20)).toBeLessThan(2);
  });
  it("walls, the gate's feet and the Cage's wire hold him", () => {
    expect(toward([0, -50], [-60, -50], 10)[0]).toBeGreaterThan(-24);
    expect(toward([0, -60], [60, -60], 10)[0]).toBeLessThan(27);
    expect(map.free(17, -14)).toBe(false);
    expect(map.free(0, -14)).toBe(true);
  });
  it("the camera never stands in a wall", () => {
    for (let z = 20; z > -120; z -= 7) for (const x of [-22, -12, 0, 12, 24]) for (const yaw of [Math.PI, Math.PI - 0.6, Math.PI + 0.6]) {
      const c = map.camAt(x, 0, z, yaw).from[0];
      // (The house fronts are at -24, the Cage's wire at 27.)
      expect(c).toBeGreaterThan(-23);
      expect(c).toBeLessThan(26);
    }
  });
  it("the ground is a kerb higher on the pavement, and flat where Gym Street comes in", () => {
    expect(HOOPS_ST.y(0, 0)).toBe(0);
    expect(HOOPS_ST.y(20, 0)).toBeCloseTo(0.5);
    expect(HOOPS_ST.y(-20, -115)).toBe(0);
  });
});
