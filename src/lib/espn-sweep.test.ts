import { describe, expect, it } from "vitest";
import { detectTrades, lineupKey, tradeKey } from "./espn-sweep";

describe("detectTrades", () => {
  it("finds a two-way swap and ignores one-way moves", () => {
    const before = new Map([["p1", "A"], ["p2", "B"], ["p3", "B"], ["p4", "C"]]);
    const after = new Map([["p1", "B"], ["p2", "A"], ["p3", "A"], ["p4", "A"]]);
    const trades = detectTrades(before, after);
    expect(trades).toHaveLength(1);
    expect(trades[0]!.moves.map((m) => m.player)).toEqual(["p1", "p2", "p3"]);
  });

  it("ignores pickups and drops", () => {
    const before = new Map([["p1", "A"]]);
    const after = new Map([["p1", "A"], ["p9", "B"]]);
    expect(detectTrades(before, after)).toEqual([]);
  });
});

describe("keys", () => {
  it("are stable whatever the order", () => {
    expect(lineupKey({ b: "BE", a: "QB" })).toBe(lineupKey({ a: "QB", b: "BE" }));
    const t = { a: "A", b: "B", moves: [{ player: "p1", from: "A", to: "B" }, { player: "p2", from: "B", to: "A" }] };
    expect(tradeKey(2026, 10, t)).toBe("espn-sweep:2026:10:p1>B,p2>A");
  });
});
