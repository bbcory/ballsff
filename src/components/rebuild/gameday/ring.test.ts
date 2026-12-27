import { describe, expect, it } from "vitest";
import { ring, RING, ringed, spread, WIDE, type Held } from "./ring";

const at = (m: { x: number; y: number }, by: [number, number]) => Math.hypot(m.x + by[0] - 20, m.y + by[1] - 30);
describe("a ring round the pile", () => {
  it("slows a man to a stop at its edge, and never carries him across", () => {
    const held: Held = new Map();
    let last = 9;
    for (let y = 36; y > 24; y -= 0.1) {
      const m = { id: "a", x: 20, y }, by = ring(held, 20, 30, [m], 1 / 60).get("a")!;
      expect(at(m, by)).toBeGreaterThan(RING - 0.01);
      expect(m.y + by[1]).toBeGreaterThan(30);
      expect(at(m, by)).toBeLessThanOrEqual(last + 0.001);
      last = at(m, by);
    }
    expect(last).toBeCloseTo(RING, 2);
  });
  it("lets one who is inside step out, not jump", () => {
    const held: Held = new Map(), m = { id: "a", x: 20.5, y: 30 };
    expect(at(m, ring(held, 20, 30, [m], 1 / 60).get("a")!)).toBeLessThan(0.6);
    let d = 0;
    for (let i = 0; i < 60; i++) d = at(m, ring(held, 20, 30, [m], 1 / 60).get("a")!);
    expect(d).toBeCloseTo(RING, 2);
  });
  it("leaves whoever is well outside where he is", () => {
    expect(ringed(5)).toBe(5);
    expect(ring(new Map(), 20, 30, [{ id: "a", x: 26, y: 30 }], 1 / 60).get("a")).toEqual([0, 0]);
  });
});

describe("after a dead ball", () => {
  it("moves two on one spot half a step each, and nobody who stands clear", () => {
    const by = spread([{ id: "a", x: 20, y: 30 }, { id: "b", x: 20.15, y: 30 }, { id: "c", x: 26, y: 30 }]);
    expect(20.15 + by.get("b")![0] - (20 + by.get("a")![0])).toBeCloseTo(WIDE, 5);
    expect(by.get("c")).toEqual([0, 0]);
  });
});
