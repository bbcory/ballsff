import { describe, expect, it } from "vitest";
import { PLANE, planeAt, planeWinks } from "./corner-plane";

describe("the city's plane at night", () => {
  it("is in the sky once every few minutes, slow, from left to right and climbing, and its red light winks", () => {
    let up = 0;
    for (let t = 0; t < PLANE.every; t++) up += planeAt(t) ? 1 : 0;
    expect(up).toBe(PLANE.takes);
    const [a, b] = [planeAt(20)!, planeAt(20 + PLANE.takes - 0.01)!];
    expect(a[0]).toBeLessThan(0);
    expect(b[0]).toBeGreaterThan(0);
    expect(b[1]).toBeGreaterThan(a[1]);
    expect(planeAt(19.9)).toBeNull();
    expect([planeWinks(0), planeWinks(0.6)]).toEqual([true, false]);
  });
});
