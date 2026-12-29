import { describe, expect, it } from "vitest";
import { SwingHolds, wanted, WIDEST } from "./swing-holds";

const TAN = Math.tan((25 * Math.PI) / 360);
const inside = (s: { x: number; y: number; z: number }, to: [number, number, number], aspect = 2.17) =>
  Math.abs(Math.tan(Math.atan2(s.x, -s.z) - to[0])) / (TAN * to[2] * aspect) <= 1 && Math.abs(Math.tan(Math.atan2(s.y, -s.z) - to[1])) / (TAN * to[2]) <= 1;

describe("the swing keeps him whole", () => {
  it("asks nothing when he is in the picture already", () => {
    expect(wanted([{ x: 0, y: -5, z: -60 }, { x: 0, y: 1, z: -60 }], TAN, 2.17)).toEqual([0, 0, 1]);
  });
  it("leans and opens enough to have him in from well too low, and never opens far", () => {
    const him = [{ x: 3, y: -20, z: -60 }, { x: 3, y: -14, z: -60 }];
    const to = wanted(him, TAN, 2.17);
    expect(to[2]).toBe(WIDEST);
    expect(to[1]).toBeLessThan(0);
    for (const s of him) expect(inside(s, to)).toBe(true);
  });
  it("gets there without overshooting or a jump, and goes back", () => {
    const hold = new SwingHolds();
    let last = 0, most = 0;
    for (let i = 0; i < 60; i++) {
      hold.step([0.2, 0, 1.4], 1 / 60);
      expect(hold.at[0]).toBeLessThanOrEqual(0.2 + 1e-9);
      expect(hold.at[0]).toBeGreaterThanOrEqual(last);
      most = Math.max(most, hold.at[2] - 1);
      last = hold.at[0];
    }
    expect(last).toBeCloseTo(0.2, 3);
    expect(most).toBeLessThanOrEqual(0.4 + 1e-9);
    expect(WIDEST).toBeLessThanOrEqual(1.2);
    for (let i = 0; i < 180; i++) hold.step(null, 1 / 60);
    expect(hold.at[0]).toBeCloseTo(0, 3);
    expect(hold.at[2]).toBeCloseTo(1, 3);
  });
});
