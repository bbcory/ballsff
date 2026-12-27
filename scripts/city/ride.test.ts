import { describe, expect, it } from "vitest";
import { DOOR, doorAt, riderAt, RIDERS, ROUND, STANDS } from "./ride";

const DT = 1 / 30;
describe("who takes the tram", () => {
  it("nobody jumps, and nobody is faster than a man runs", () => {
    RIDERS.forEach((r, i) => {
      let was = riderAt(i, 0), seen = 0;
      for (let t = 0; t < ROUND * 2; t += DT) {
        const p = riderAt(i, t);
        if (p && was) {
          expect(Math.hypot(p.x - was.x, p.z - was.z) / DT, `${i} at ${t.toFixed(1)}`).toBeLessThan(r.runs ? 16 : 7.5);
          expect(p.gone).toBeGreaterThanOrEqual(was.gone - 1e-6);
        }
        if (p) seen++;
        was = p;
      }
      expect(seen).toBeGreaterThan(60);
    });
  });
  it("they go through the door only while it is open and the tram stands", () => {
    RIDERS.forEach((_, i) => {
      for (let t = 0; t < ROUND; t += DT) {
        const p = riderAt(i, t);
        if (p && p.z < DOOR.z) {
          expect(doorAt(t), `${i} at ${t.toFixed(1)}`).toBeGreaterThan(0.8);
          expect(Math.abs(p.x - DOOR.x)).toBeLessThan(DOOR.wide / 2);
        }
      }
    });
    for (const t of [0, 20, STANDS[0], STANDS[1], 49]) expect(doorAt(t)).toBe(0);
  });
  it("nobody comes or goes in plain sight: only behind the corner, the court's fence, or in the tram", () => {
    for (const { way } of RIDERS) for (const [, x, z] of [way[0]!, way.at(-1)!]) expect(z < DOOR.z || x < -40 || x > 38).toBe(true);
  });
  it("somebody waits most of the time", () => {
    let n = 0;
    for (let t = 0; t < ROUND; t += DT) if (RIDERS.some((_, i) => riderAt(i, t))) n++;
    expect((n * DT) / ROUND).toBeGreaterThan(0.8);
  });
});
