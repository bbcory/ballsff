import { describe, expect, it } from "vitest";
import { PACE, pacer, sharpen, startRatio } from "./pace";

describe("the City on a phone", () => {
  it("starts less sharp on a phone than on a computer", () => {
    expect(startRatio(true, 3)).toBe(1.25);
    expect(startRatio(false, 3)).toBe(2);
    expect(startRatio(true, 1)).toBe(1);
  });
  it("goes down while slow, gives up the glow last, and goes up only the first time", () => {
    let s = { ratio: 1.25, glow: true };
    s = sharpen(s, 34, true, 3);
    expect(s.ratio).toBe(1);
    s = sharpen(s, 34, false, 3);
    expect(s.ratio).toBe(0.8);
    s = sharpen(s, 40, false, 3);
    expect(s).toEqual({ ratio: 0.8, glow: false });
    expect(sharpen({ ratio: 1.25, glow: true }, 90, true, 3).ratio).toBe(0.8);
    expect(sharpen({ ratio: 1.25, glow: true }, 9, true, 3).ratio).toBe(1.75);
    expect(sharpen({ ratio: 1, glow: true }, 9, false, 3).ratio).toBe(1);
  });
  it("builds only with the thumb off for a while and pictures coming quickly", () => {
    const p = pacer();
    for (let i = 0; i < 100; i++) p.frame(16, true);
    expect(p.calm()).toBe(false);
    for (let i = 0; i < 70; i++) p.frame(16, false);
    expect(p.calm()).toBe(true);
    for (let i = 0; i < 12; i++) p.frame(40, false);
    expect(p.calm()).toBe(false);
  });
  it("judges the walking after two seconds of it", () => {
    const p = pacer();
    let said: number | null = null, n = 0;
    while (said === null) (said = p.frame(50, true)), n++;
    expect(said).toBe(50);
    expect(n * 50).toBe(PACE.window);
  });
});
