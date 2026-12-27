import { describe, expect, it } from "vitest";
import { oneEndCues, oneEndQuiet, oneEndSound } from "./one-end";

const go = (balls: number[], from = 10) =>
  balls.map((p, i) => oneEndCues("ball", p, from + i * 0.105));
describe("ONE ON ONE's end", () => {
  it("each ball is higher than the one before, also after a nothing, and the next go begins at the bottom again", () => {
    const rates = go([1, 1, 1, 1]).map((c) => c[0]!.rate);
    for (let i = 1; i < 4; i++) expect(rates[i]!).toBeGreaterThan(rates[i - 1]! * 1.1);
    const gap = go([1, 0, 1, 1], 20);
    expect(gap[1]!.map((c) => c.id)).toEqual(["oneNone"]);
    expect(gap[2]![0]!.rate).toBeCloseTo(rates[2]!);
    expect(go([1], 30)[0]![0]!.rate).toBe(1);
    // (Right after a tap, however quick he is.)
    oneEndQuiet();
    expect(go([1], 30.2)[0]![0]!.rate).toBe(1);
  });
  it("more points are stronger, a 10 rings, a 0 is the smallest of all", () => {
    const vol = [0, 1, 2, 4, 5, 8, 10].map((p, i) => go([p], 40 + i * 5)[0]!);
    for (let i = 1; i < vol.length; i++)
      expect(vol[i]![0]!.vol).toBeGreaterThan(vol[i - 1]![0]!.vol);
    expect(vol.map((c) => c.length)).toEqual([1, 1, 1, 1, 1, 1, 2]);
    expect(vol[6]![1]!.id).toBe("oneGold");
  });
  it("the total is one hit, and none for a go of nothing; a new best is the biggest", () => {
    expect(oneEndCues("total", 12, 100).map((c) => c.id)).toEqual(["oneTotal"]);
    expect(oneEndCues("total", 0, 100)).toEqual([]);
    const best = oneEndCues("best", 1, 101);
    expect(best.map((c) => c.id)).toEqual(["oneBest", "fenceRoar"]);
    expect(best[0]!.vol).toBeGreaterThan(0.56);
    // (They went up for the last ball a moment ago: not again.)
    expect(oneEndCues("best", 1, 102, 2).map((c) => c.id)).toEqual(["oneBest"]);
  });
  it("does nothing where there is no sound", () =>
    expect(() => (oneEndSound("best"), oneEndQuiet())).not.toThrow());
});
