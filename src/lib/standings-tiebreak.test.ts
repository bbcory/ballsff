import { describe, expect, it } from "vitest";

import { headToHeadPct } from "./standings-tiebreak";

const record = (games: [string, string][]) => {
  const m = new Map<string, number>();
  for (const [w, l] of games) m.set(`${w}>${l}`, (m.get(`${w}>${l}`) ?? 0) + 1);
  return (a: string, b: string) => m.get(`${a}>${b}`) ?? 0;
};

describe("headToHeadPct", () => {
  it("ranks a three-way tie by record against the other tied teams", () => {
    const pct = headToHeadPct(["a", "b", "c"], record([["a", "b"], ["a", "c"], ["b", "c"]]));
    expect(pct.get("a")).toBe(1);
    expect(pct.get("b")).toBe(0.5);
    expect(pct.get("c")).toBe(0);
  });

  it("gives everyone the same value in a rock-paper-scissors tie, so the next tiebreak decides", () => {
    const pct = headToHeadPct(["a", "b", "c"], record([["a", "b"], ["b", "c"], ["c", "a"]]));
    expect(new Set(pct.values()).size).toBe(1);
  });

  it("treats teams that never met as even", () => {
    expect(headToHeadPct(["a", "b"], record([])).get("a")).toBe(0.5);
  });
});
