import { describe, expect, it } from "vitest";
import { judge, ORDINARY_THUMB, ordinaryFt, perfectHalf, readFt } from "./shot";

/** What a thumb off by `off` steps (a bell curve) makes of a man's free throws. */
function made(ft: number, off: number, narrow = 1) {
  const a = { ft } as Parameters<typeof readFt>[0];
  const read = readFt(a);
  const half = perfectHalf(ft, "ft");
  let sum = 0;
  let all = 0;
  for (let err = -20; err <= 20; err += 0.25) {
    const w = Math.exp(-0.5 * (err / off) ** 2);
    sum += w * Math.min(0.995, read.base + judge(err, ft, read, 0, 0, half * narrow).delta - ordinaryFt(half));
    all += w;
  }
  return { base: read.base, pct: sum / all };
}

describe("free throws by hand", () => {
  it("an ordinary thumb shoots the man's real percentage, whoever he is", () => {
    for (const ft of [45, 60, 70, 80, 90]) {
      const r = made(ft, ORDINARY_THUMB);
      expect(Math.abs(r.pct - r.base)).toBeLessThan(0.006);
    }
  });
  it("a better thumb makes more, a worse one fewer, and late in a close game costs a little", () => {
    for (const ft of [55, 75, 90]) {
      const even = made(ft, ORDINARY_THUMB).pct;
      expect(made(ft, 2).pct).toBeGreaterThan(even + 0.005);
      expect(made(ft, 6).pct).toBeLessThan(even - 0.01);
      expect(made(ft, ORDINARY_THUMB, 0.8).pct).toBeLessThan(even);
      expect(made(ft, ORDINARY_THUMB, 0.8).pct).toBeGreaterThan(even - 0.03);
    }
  });
});
