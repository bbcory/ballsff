import { describe, expect, it } from "vitest";
import { FERRY, buoyOn, ferryAt } from "./corner-far";

describe("the ferry across the bay", () => {
  it("goes from shore to shore in ninety seconds and back, never past either", () => {
    expect(ferryAt(0).x).toBe(FERRY.x0);
    expect(ferryAt(FERRY.secs).x).toBeCloseTo(FERRY.x1, 5);
    expect(ferryAt(2 * FERRY.secs).x).toBeCloseTo(FERRY.x0, 5);
    for (let t = 0; t < 400; t += 0.5) {
      const { x } = ferryAt(t);
      expect(x).toBeGreaterThanOrEqual(FERRY.x0 - 1e-6);
      expect(x).toBeLessThanOrEqual(FERRY.x1 + 1e-6);
    }
  });
  it("waits at each shore, and never jumps", () => {
    expect(ferryAt(2).x).toBe(FERRY.x0);
    expect(ferryAt(FERRY.secs - 2).x).toBeCloseTo(FERRY.x1, 5);
    let was = ferryAt(0).x;
    for (let t = 1 / 30; t < 200; t += 1 / 30) {
      const x = ferryAt(t).x;
      expect(Math.abs(x - was)).toBeLessThan(1);
      was = x;
    }
  });
  it("heads right on the way out and left on the way back", () => {
    expect(ferryAt(30).way).toBe(1);
    expect(ferryAt(FERRY.secs + 30).way).toBe(-1);
  });
});
describe("the buoy", () => {
  it("is on one second in three", () => {
    let on = 0;
    for (let t = 0; t < 30; t += 0.1) on += buoyOn(t) ? 1 : 0;
    expect(on / 300).toBeCloseTo(1 / 3, 1);
  });
});
