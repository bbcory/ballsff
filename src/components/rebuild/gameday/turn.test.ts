import { describe, expect, it } from "vitest";
import { turnedDelta, turnedXY, wayOf, type Way } from "./turn";

const W = 390;
const H = 844;
const box = { left: 0, top: 0, right: W, width: W, height: H };
/** Where the style puts a point of the game on the real screen. */
const shown = (to: Way, x: number, y: number): [number, number] => (to === 1 ? [W - y, x] : [y, H - x]);

describe("the game turned both ways", () => {
  it("a touch lands on what is drawn there, both ways", () => {
    for (const to of [1, -1] as const)
      for (const [x, y] of [[0, 0], [800, 20], [30, 370], [500, 200]] as const) {
        const [a, b, w, h] = turnedXY(to, ...shown(to, x, y), box);
        expect([a, b, w, h]).toEqual([x, y, H, W]);
      }
  });
  it("a drag goes the way the finger goes", () => {
    for (const to of [1, -1] as const) {
      const [ax, ay] = shown(to, 100, 100);
      const [bx, by] = shown(to, 130, 90);
      const [dx, dy] = turnedDelta(to, bx - ax, by - ay);
      expect([dx, dy]).toEqual([30, -10]);
    }
  });
  it("reads which side is up, and leaves it when upright or flat", () => {
    expect(wayOf(0, -80)).toBe(1); // right side up
    expect(wayOf(0, 80)).toBe(-1);
    expect(wayOf(5, -45)).toBe(1); // tilted back, as in a lap
    expect(wayOf(5, 45)).toBe(-1);
    expect(wayOf(180, -80)).toBe(-1); // past straight up both numbers jump; the side doesn't
    expect(wayOf(70, 10)).toBe(null);
    expect(wayOf(2, 5)).toBe(null);
  });
});
