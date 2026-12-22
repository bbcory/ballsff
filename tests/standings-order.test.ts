import { describe, expect, it } from "vitest";
import { standingsOrder } from "../src/lib/standings-order";

const r = (seed: number, winPct: number, wins = 0, points = 0) => ({ seed, winPct, wins, points });

describe("standingsOrder", () => {
  it("puts an alphabetical NFL division in seed order (AFC East, Dec 21 2026)", () => {
    // BUF 12-2 seed 1, MIA 1-13 seed 16, NE 7-6 seed 8, NYJ 5-9 seed 11
    expect(standingsOrder("nfl", [r(1, 0.857), r(16, 0.071), r(8, 0.538), r(11, 0.357)])).toEqual([0, 2, 3, 1]);
  });
  it("flips an NBA division sent worst-first", () => {
    expect(standingsOrder("nba", [r(12, 0.379), r(9, 0.429), r(7, 0.517), r(3, 0.655), r(1, 0.724)])).toEqual([4, 3, 2, 1, 0]);
  });
  it("falls back to win percentage when seeds are missing or repeat", () => {
    expect(standingsOrder("mlb", [r(0, 0.4, 60), r(0, 0.6, 90), r(0, 0.5, 80)])).toEqual([1, 2, 0]);
    expect(standingsOrder("nfl", [r(3, 0.4), r(3, 0.6)])).toEqual([1, 0]);
  });
  it("ranks hockey and soccer by points without seeds", () => {
    expect(standingsOrder("soccer", [r(0, 0, 0, 20), r(0, 0, 0, 35), r(0, 0, 0, 28)])).toEqual([1, 2, 0]);
  });
  it("keeps the feed's order for college", () => {
    expect(standingsOrder("ncaam", [r(0, 0.3), r(0, 0.9)])).toEqual([0, 1]);
  });
  it("keeps the feed's order on ties", () => {
    expect(standingsOrder("nba", [r(0, 0.5, 10), r(0, 0.5, 10)])).toEqual([0, 1]);
  });
});
