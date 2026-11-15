import { describe, expect, it } from "vitest";
import { boxesLeft, boxSavings, DEFAULT_BOX_SETTINGS, giftOddsRows, hitIndex, hitLabel, normalizeBoxSettings, oneIn, perPack } from "../src/lib/pack-boxes";

describe("pack boxes", () => {
  it("normalizes settings and keeps defaults for junk", () => {
    expect(normalizeBoxSettings(null)).toEqual(DEFAULT_BOX_SETTINGS);
    const s = normalizeBoxSettings({ perDay: 999, sizes: { 10: { prices: { nba: -5, nfl_off: 1200 }, hit: "nope" }, 20: { enabled: false, hit: "super" } } });
    expect(s.perDay).toBe(50);
    expect(s.sizes[10].prices.nba).toBe(1);
    expect(s.sizes[10].prices.nfl_off).toBe(1200);
    expect(s.sizes[10].prices.nfl_def).toBe(700);
    expect(s.sizes[10].hit).toBe("glass");
    expect(s.sizes[20]).toMatchObject({ enabled: false, hit: "super" });
  });
  it("savings and per-pack price", () => {
    expect(boxSavings(1000, 10, 250)).toBe(60);
    expect(boxSavings(1800, 20, 250)).toBe(64);
    expect(boxSavings(3000, 10, 250)).toBe(0);
    expect(perPack(1800, 20)).toBe(90);
  });
  it("hit lands inside the box", () => {
    for (const r of [0, 0.5, 0.9999]) { const i = hitIndex(10, () => r); expect(i).toBeGreaterThanOrEqual(0); expect(i).toBeLessThan(10); }
  });
  it("daily box limit", () => {
    expect(boxesLeft(DEFAULT_BOX_SETTINGS, 0)).toBe(2);
    expect(boxesLeft(DEFAULT_BOX_SETTINGS, 5)).toBe(0);
    expect(boxesLeft({ ...DEFAULT_BOX_SETTINGS, enabled: false }, 0)).toBe(0);
    expect(boxesLeft(DEFAULT_BOX_SETTINGS, 5, true)).toBe(99);
    expect(hitLabel("goldfoil")).toBe("Gold Foil or better");
  });
});

describe("gift box odds preview", () => {
  it("boosts rare finishes and works out the chance per box", () => {
    const normal = giftOddsRows(1, 10).find((r) => r.finish === "goldfoil")!;
    const juiced = giftOddsRows(3, 10).find((r) => r.finish === "goldfoil")!;
    expect(juiced.perCard).toBeCloseTo(normal.perCard * 3, 6);
    expect(juiced.inBox).toBeGreaterThan(normal.inBox);
    expect(normal.inBox).toBeCloseTo(1 - Math.pow(1 - 0.009, 30), 6);
  });
  it("reads as 1 in N", () => {
    expect(oneIn(0.02)).toBe("1 in 50");
    expect(oneIn(0.25)).toBe("1 in 4");
    expect(oneIn(0.4)).toBe("1 in 2.5");
  });
});
