import { describe, expect, it } from "vitest";
import { playMates } from "../../../../scripts/park/two-mates";

describe("TWO ON TWO for two friends on two pretend phones", () => {
  it("plays a drive to its end, both phones say the same of it, and the friend's phone plays exactly the first one's downs", () => {
    for (const [seed, ms] of [[3, 30], [3, 100], [5, 100], [8, 150]] as const) {
      const r = playMates({ seed, ms, lost: 0.03 });
      expect(r.over, `seed ${seed}, ${ms} ms`).toBe(true);
      expect(r.same, `seed ${seed}, ${ms} ms`).toBe(true);
      expect(r.downs).toBeGreaterThan(0);
      expect(r.checked).toBeGreaterThan(5);
      expect(r.wrong, `seed ${seed}, ${ms} ms`).toBe(0);
      expect(r.left, `seed ${seed}, ${ms} ms`).toBe(0);
    }
  }, 120_000);
  it("the second receiver is the friend's: his stick moves him on the phone that runs the down, and his press counts on the step his screen showed", () => {
    let steered = 0, presses = 0, old = 0, his = 0;
    for (const seed of [3, 4, 5, 6]) {
      const r = playMates({ seed, ms: 100, lost: 0.03 });
      (steered += r.steered), (presses += r.ages.length), (old += r.old), (his += r.his);
      // (At 100 ms each way his picture is a fifth of a second behind; a press is that old when it arrives, and is put back there.)
      expect(Math.max(0, ...r.ages)).toBeLessThanOrEqual(30);
      expect(r.behindMost).toBeLessThan(40);
    }
    expect(steered).toBeGreaterThan(500);
    expect(his).toBeGreaterThan(0);
    expect(presses).toBeGreaterThan(0);
    expect(old).toBe(0);
  }, 120_000);
  it("on a perfect line the friend's phone is three steps behind and nothing is ever played again for nothing", () => {
    const r = playMates({ seed: 3, ms: 0, lost: 0 });
    expect(r.over && r.same).toBe(true);
    expect(r.wrong).toBe(0);
    expect(r.behindMost).toBeLessThanOrEqual(6);
  }, 60_000);
});
