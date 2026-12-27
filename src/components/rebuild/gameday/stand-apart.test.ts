import { describe, expect, it } from "vitest";
import { CLEAR, onHim, standApart, WIDE } from "./stand-apart";

const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const put = (m: { x: number; y: number }[], by: [number, number][]) => by.map(([dx, dy], i) => ({ x: m[i]!.x + dx, y: m[i]!.y + dy }));
const down = [{ x1: 20, y1: 30, x2: 22, y2: 30 }];
describe("nobody stands in a man who is down, nor in another", () => {
  it("keeps everybody clear of the whole length of him, and of each other", () => {
    const movers = [{ x: 20, y: 30 }, { x: 21.8, y: 30.1 }, { x: 21, y: 29.9 }];
    const at = put(movers, standApart(down, movers));
    for (const [i, a] of at.entries()) {
      expect(gap(a, onHim(down[0]!, a)), `${i}`).toBeGreaterThan(CLEAR - 0.05);
      for (const b of at.slice(i + 1)) expect(gap(a, b)).toBeGreaterThan(WIDE - 0.05);
    }
  });
  it("does not let him walk over: he stays on the side he was drawn on", () => {
    const m = { x: 21, y: 31.5, was: { x: 21, y: 28.8 } };
    const [at] = put([m], standApart(down, [m]));
    expect(at!.y).toBeLessThan(30 - CLEAR + 0.05);
  });
  it("leaves whoever stands clear where he is", () => {
    expect(standApart(down, [{ x: 25, y: 30 }])).toEqual([[0, 0]]);
  });
});
