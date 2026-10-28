import { describe, expect, it } from "vitest";
import { bestLineup, confidenceBand, consensusRank, expectationSeries, makeItFair, marketSignal, pickValue, playoffWeighted, rankGap, roleFactor, touchShare, usageTrend } from "../src/lib/trade-lab";

describe("trade lab math", () => {
  it("band widens with volatility and brackets the likely value", () => {
    const b = confidenceBand(5000, 0.2);
    expect(b.low).toBe(4000);
    expect(b.likely).toBe(5000);
    expect(b.high).toBeGreaterThan(5000);
  });
  it("playoff weeks count double", () => {
    const r = playoffWeighted({ 14: 10, 15: 10 }, [15]);
    expect(r.total).toBe(30);
    expect(r.share).toBeCloseTo(0.67, 2);
  });
  it("falling carries read as a down trend", () => {
    expect(usageTrend([23, 21, 19, 15])).toBe("down");
  });
  it("flags sell-high when the market ranks him well above our model", () => {
    expect(marketSignal(20, 5)).toBe("sell-high");
    expect(marketSignal(5, 20)).toBe("buy-low");
    expect(marketSignal(10, 12)).toBeNull();
  });
  it("a worse team's pick is worth more", () => {
    expect(pickValue(1, 10, 10)).toBeGreaterThan(pickValue(1, 1, 10));
    expect(pickValue(2, 10, 10)).toBeLessThan(pickValue(1, 10, 10));
  });
  it("gap is positive when you rank him higher than consensus", () => {
    expect(rankGap(3, consensusRank([8, 10, null]))).toBe(6);
  });
  it("make-it-fair picks the closest single add", () => {
    expect(makeItFair(1000, [{ id: "a", value: 400 }, { id: "b", value: 1100 }])?.id).toBe("b");
  });
  it("lineup fills flex with the best leftover", () => {
    const r = bestLineup([{ id: "1", position: "RB", points: 15 }, { id: "2", position: "RB", points: 12 }, { id: "3", position: "WR", points: 9 }], [{ slot: "RB", count: 1 }, { slot: "WR", count: 1 }, { slot: "FLEX", count: 1 }]);
    expect(r.total).toBe(36);
  });
});

import { streamerMultiplier } from "../src/lib/trade-lab";
describe("streamable positions", () => {
  it("kickers keep 25% and defenses 40% of trade surplus", () => {
    expect(streamerMultiplier("K")).toBe(0.25);
    expect(streamerMultiplier("DEF")).toBe(0.4);
    expect(streamerMultiplier("WR")).toBe(1);
  });
});
