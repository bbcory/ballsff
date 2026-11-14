import { describe, expect, it } from "vitest";
import { isTabSwipe } from "../src/lib/tab-swipe";

const s = (x: number, y = 400, t = 0, blocked = false) => ({ x, y, t, blocked });
describe("tab swipe", () => {
  it("a deliberate flat flick changes tabs", () => {
    expect(isTabSwipe(s(300), { x: 120, y: 410, t: 300 }, 390)).toBe(1);
    expect(isTabSwipe(s(100), { x: 280, y: 395, t: 300 }, 390)).toBe(-1);
  });
  it("a scroll that drifts sideways doesn't", () => {
    expect(isTabSwipe(s(300), { x: 180, y: 520, t: 300 }, 390)).toBe(0);
    expect(isTabSwipe(s(300), { x: 230, y: 410, t: 200 }, 390)).toBe(0); // too short
  });
  it("slow drags, edge starts and blocked areas don't", () => {
    expect(isTabSwipe(s(300), { x: 100, y: 400, t: 1200 }, 390)).toBe(0);
    expect(isTabSwipe(s(10), { x: 250, y: 400, t: 200 }, 390)).toBe(0);
    expect(isTabSwipe(s(300, 400, 0, true), { x: 80, y: 400, t: 200 }, 390)).toBe(0);
  });
});
