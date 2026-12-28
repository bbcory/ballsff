import { describe, expect, it } from "vitest";
import { PACE, pacer, sharpen, startRatio } from "./pace";

describe("the City on a phone", () => {
  it("starts sharp", () => {
    expect(startRatio(true, 3)).toBe(2);
    expect(startRatio(false, 3)).toBe(2);
    expect(startRatio(true, 1)).toBe(1);
  });
  it("steps down a little at a time to 1.6, never for an even 30, and keeps the glow", () => {
    let s = { ratio: 2, glow: true };
    expect(sharpen(s, 16.7)).toEqual(s);
    expect(sharpen(s, 33.4)).toEqual(s);
    const seen: number[] = [];
    for (let i = 0; i < 6; i++) seen.push((s = sharpen(s, 25)).ratio);
    expect(seen).toEqual([1.9, 1.8, 1.7, 1.6, 1.6, 1.6]);
    expect(s.glow).toBe(true);
    expect(sharpen({ ratio: 1, glow: true }, 90)).toEqual({ ratio: 1, glow: true });
  });
  it("judges the walking after five seconds of it", () => {
    const p = pacer();
    let said: number | null = null, n = 0;
    while (said === null) (said = p.frame(50, true)), n++;
    expect(said).toBe(50);
    expect(n * 50).toBe(PACE.window);
  });
});
