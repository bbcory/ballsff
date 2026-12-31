import { describe, expect, it } from "vitest";
import { cutOff, measure, type Frame } from "./measure";

const screen = { w: 390, h: 844 };
const at = (x: number, y: number, n = 5, covers?: Frame["covers"]): Frame[] => Array.from({ length: n }, (_, i) => ({ t: i / 10, points: { head: { x, y } }, covers }));

describe("cut off", () => {
  it("is nothing while he is in the free picture and the scene waits", () => {
    expect(cutOff(measure({ id: "a", length: 2, leaves: 2 }, screen, at(100, 100)))).toBe(false);
  });
  it("says how long and how far past the edge", () => {
    expect(measure({ id: "a", length: 1 }, screen, at(400, 100)).out).toEqual([{ joint: "head", seconds: 0.5, px: 10, by: "edge" }]);
  });
  it("says how deep under a button", () => {
    expect(measure({ id: "a", length: 1 }, screen, at(100, 800, 2, [{ x: 0, y: 780, w: 390, h: 64 }])).out[0]).toMatchObject({ px: 20, by: "cover" });
  });
  it("says what was never seen when the scene left first", () => {
    expect(measure({ id: "a", length: 3, leaves: 1.8 }, screen, at(100, 100)).early).toBe(1.2);
  });
});
