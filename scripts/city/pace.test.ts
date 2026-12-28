import { describe, expect, it } from "vitest";
import { at, fresh, PACE, pacer, sharpen, startRatio } from "./pace";

describe("the City on a phone", () => {
  it("starts sharp", () => {
    expect(startRatio(true, 3)).toBe(2);
    expect(startRatio(false, 3)).toBe(2);
    expect(startRatio(true, 1)).toBe(1);
  });
  it("gives up the moving shadow, the shadow, the beams, the sparkle, then sharpness to 1.6, never for an even 30, never the glow", () => {
    let s = fresh(2);
    expect(sharpen(s, 16.7).level).toBe(0);
    expect(sharpen(s, 33.4)).toEqual(s);
    const seen: number[] = [];
    for (let i = 0; i < 10; i++) seen.push((s = sharpen(s, 25)).ratio);
    expect(seen).toEqual([2, 2, 2, 2, 1.9, 1.8, 1.7, 1.6, 1.6, 1.6]);
    expect(at(1, 2)).toEqual({ sunLive: false, sun: true, beams: true, glitter: true, ratio: 2 });
    expect(at(2, 2)).toEqual({ sunLive: false, sun: false, beams: true, glitter: true, ratio: 2 });
    expect(at(4, 2)).toEqual({ sunLive: false, sun: false, beams: false, glitter: false, ratio: 2 });
    expect(s.glow).toBe(true);
    let low = fresh(1);
    for (let i = 0; i < 8; i++) low = sharpen(low, 90);
    expect([low.ratio, low.level]).toEqual([1, 4]);
  });
  it("comes back up after a long good while, and is slower to try a step that was too much", () => {
    let s = sharpen(sharpen(fresh(2), 25), 25);
    for (let i = 0; i < PACE.up; i++) s = sharpen(s, 16.7);
    expect(s.level).toBe(1);
    s = sharpen(s, 25);
    expect(s.level).toBe(2);
    for (let i = 0; i < PACE.up; i++) s = sharpen(s, 16.7);
    expect(s.level).toBe(2);
    for (let i = 0; i < PACE.up; i++) s = sharpen(s, 16.7);
    expect(s.level).toBe(1);
  });
  it("judges the walking after five seconds of it", () => {
    const p = pacer();
    let said: number | null = null, n = 0;
    while (said === null) (said = p.frame(50, true)), n++;
    expect(said).toBe(50);
    expect(n * 50).toBe(PACE.window);
  });
});
