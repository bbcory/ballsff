import { describe, expect, it } from "vitest";
import { BED_EDGE, BED_LONG, bedOf } from "./bed";

const R = 44100;
describe("a place's bed", () => {
  // (A slow swell over a tone: a hard seam would show as a jump.)
  const long = Float32Array.from(
    { length: R * 60 },
    (_, i) => 0.05 * Math.sin(i / 40) * (1 + 0.5 * Math.sin(i / (R * 7))),
  );
  const o = bedOf(long, 2);
  const [n, e] = [BED_LONG * R, Math.round(BED_EDGE * R)];
  it("goes round without a jump, and the same again outside its ends", () => {
    let step = 0;
    for (let i = 1; i < o.length; i++) step = Math.max(step, Math.abs(o[i]! - o[i - 1]!));
    expect(step).toBeLessThan(0.02);
    for (const i of [0, 100, e - 1]) expect(o[i]).toBeCloseTo(o[i + n]!, 6);
  });
  it("is packed at its one height", () => {
    const rms = Math.sqrt(o.reduce((s, v) => s + v * v, 0) / o.length);
    expect(20 * Math.log10(rms)).toBeCloseTo(-20, 0);
  });
});
