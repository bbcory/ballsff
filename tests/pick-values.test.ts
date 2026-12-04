import { describe, expect, it } from "vitest";
import { buildClassCurve, curveNote, curveRange, curveValue, legacyPickValue, parseMarketPick, type MarketPick } from "../src/lib/pick-values";

// The market's own rows on Dec 3, 2026 (one-quarterback), as the feed names them.
const ROWS: [string, number][] = [
  ["2027 1st (Early)", 4887], ["2027 1st (Mid)", 3218], ["2027 1st", 2782], ["2027 1st (Late)", 2521],
  ["2028 1st", 2195], ["2027 2nd (Early)", 2060], ["2029 1st", 1838], ["2027 2nd (Mid)", 1741], ["2027 2nd (Late)", 1500],
  ["2028 2nd", 1200], ["2027 3rd (Mid)", 900],
];
const market = ROWS.map(([n, v]) => parseMarketPick(n, v, Math.round(v * 1.1))!).filter(Boolean) as MarketPick[];
const base = { nextClass: 2027, teams: 12, rounds: 4, superflex: false, market };

describe("pick values", () => {
  it("reads the market's pick names", () => {
    expect(parseMarketPick("2027 1st (Early)", 4887, 5000)).toEqual({ season: 2027, round: 1, tier: "early", slot: null, value: 4887, sf: 5000 });
    expect(parseMarketPick("2028 2nd", 1200, 0)).toEqual({ season: 2028, round: 2, tier: null, slot: null, value: 1200, sf: 1200 });
    expect(parseMarketPick("2027 Pick 1.03", 4500, 4600)).toMatchObject({ round: 1, slot: 3, tier: null });
    expect(parseMarketPick("Jahmyr Gibbs", 11896, 1)).toBeNull();
    expect(parseMarketPick("2027 1st", 0, 0)).toBeNull();
  });
  it("follows the market for the class, and is not a straight line", () => {
    const c = buildClassCurve({ ...base, season: 2027 });
    expect(c.source).toBe("market");
    expect(c.values).toHaveLength(48);
    // Thirds of round one land near the market's early / mid / late.
    const avg = (a: number, b: number) => c.values.slice(a, b).reduce((x, y) => x + y, 0) / (b - a);
    expect(avg(0, 4)).toBeGreaterThan(4300); expect(avg(0, 4)).toBeLessThan(5500);
    expect(Math.abs(avg(4, 8) - 3218)).toBeLessThan(260);
    expect(Math.abs(avg(8, 12) - 2521)).toBeLessThan(200);
    // Never rises, and the steps shrink: 1.01→1.02 is a bigger drop than 1.11→1.12.
    for (let k = 1; k < c.values.length; k++) expect(c.values[k]!).toBeLessThanOrEqual(c.values[k - 1]!);
    expect(c.values[0]! - c.values[1]!).toBeGreaterThan(3 * (c.values[10]! - c.values[11]!));
    expect(c.values[0]!).toBeGreaterThan(4887);
    // Far below the old chart, which had a mid first at 5,220 against a market 3,218.
    expect(curveValue(c, 1, 0.5)).toBeLessThan(legacyPickValue(1, 0.5, 0) * 0.75);
  });
  it("prices each class by its own market, not a fixed discount per year", () => {
    const y27 = buildClassCurve({ ...base, season: 2027 }), y28 = buildClassCurve({ ...base, season: 2028 }), y29 = buildClassCurve({ ...base, season: 2029 }), y30 = buildClassCurve({ ...base, season: 2030 });
    expect(Math.abs(curveValue(y28, 1, null) - 2195)).toBeLessThan(120);
    expect(Math.abs(curveValue(y29, 1, null) - 1838)).toBeLessThan(110);
    expect(curveValue(y27, 1, null)).toBeGreaterThan(curveValue(y28, 1, null));
    // A class the market doesn't price yet steps down from the nearest one that it does.
    expect(curveValue(y30, 1, null)).toBeLessThan(curveValue(y29, 1, null));
    expect(curveValue(y30, 1, null)).toBeGreaterThan(curveValue(y29, 1, null) * 0.75);
    // A stronger class costs more at the same pick.
    const hot = buildClassCurve({ ...base, season: 2028, market: market.map((p) => (p.season === 2028 && p.round === 1 ? { ...p, value: 3600 } : p)) });
    expect(curveValue(hot, 1, 0.5)).toBeGreaterThan(curveValue(y28, 1, 0.5) * 1.5);
  });
  it("five elite players then a gap: value piles into the top five and drops after", () => {
    const even = Array.from({ length: 30 }, (_, i) => 100 * Math.exp(-i / 14));
    const topHeavy = even.map((s, i) => (i < 5 ? s * 1.5 : s * 0.9));
    const flat = buildClassCurve({ ...base, season: 2027, classScores: even });
    const tiered = buildClassCurve({ ...base, season: 2027, classScores: topHeavy });
    expect(tiered.source).toBe("market+class");
    expect(tiered.cliffs).toEqual([5]);
    expect(flat.cliffs).toEqual([]);
    // 1.05 gains, 1.06 loses; the drop between them is far bigger than in an even class.
    expect(tiered.values[4]!).toBeGreaterThan(flat.values[4]! * 1.1);
    expect(tiered.values[5]!).toBeLessThan(flat.values[5]! * 0.92);
    expect(tiered.values[4]! - tiered.values[5]!).toBeGreaterThan(3 * (flat.values[4]! - flat.values[5]!));
    // Round one as a whole is worth what the market says either way.
    const sum = (c: { values: number[] }) => c.values.slice(0, 12).reduce((a, b) => a + b, 0);
    expect(Math.abs(sum(tiered) - sum(flat)) / sum(flat)).toBeLessThan(0.03);
    for (let k = 1; k < 48; k++) expect(tiered.values[k]!).toBeLessThanOrEqual(tiered.values[k - 1]!);
    expect(curveNote(tiered)).toContain("drops hardest after 1.05");
    expect(curveNote(flat)).toContain("falls off evenly");
  });
  it("superflex uses its own prices, unknown slots get a range, no market falls back", () => {
    const sf = buildClassCurve({ ...base, season: 2027, superflex: true });
    expect(curveValue(sf, 1, 0.5)).toBeGreaterThan(curveValue(buildClassCurve({ ...base, season: 2027 }), 1, 0.5));
    const c = buildClassCurve({ ...base, season: 2027 });
    const r = curveRange(c, 2, null);
    expect(r.high).toBeGreaterThan(r.mid); expect(r.mid).toBeGreaterThan(r.low);
    expect(curveRange(c, 2, 0)).toEqual({ low: c.values[12], mid: c.values[12], high: c.values[12] });
    expect(curveValue(c, 5, 0.5)).toBeLessThan(curveValue(c, 4, 0.5));
    const none = buildClassCurve({ ...base, season: 2028, market: [] });
    expect(none.source).toBe("model");
    expect(curveValue(none, 1, 0.5)).toBe(legacyPickValue(1, 0.5, 1));
    expect(curveNote(none)).toContain("standard chart");
  });
});
