import { describe, expect, it } from "vitest";
import { PACE, pacer, sharpen, startRatio } from "./pace";

describe("the City on a phone", () => {
  it("starts sharp", () => {
    expect(startRatio(true, 3)).toBe(2);
    expect(startRatio(false, 3)).toBe(2);
    expect(startRatio(true, 1)).toBe(1);
  });
  it("steps down once when truly slow, never for an even 33, and keeps the glow", () => {
    const sharp = { ratio: 2, glow: true };
    expect(sharpen(sharp, 33.4)).toEqual(sharp);
    expect(sharpen(sharp, 50)).toEqual({ ratio: 1.5, glow: true });
    expect(sharpen(sharpen(sharp, 50), 90)).toEqual({ ratio: 1.5, glow: true });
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
