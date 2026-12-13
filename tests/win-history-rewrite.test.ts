import { describe, expect, it } from "vitest";
import { rewriteForQuietEdit, spreadOf, type HistoryRow } from "../src/lib/win-history-rewrite";
import { normalCdf } from "../src/lib/win-probability";

const row = (id: string, pct: number, hp: number, ap: number, h: HistoryRow["lineup"]): HistoryRow => ({
  id, home_team_id: "A", away_team_id: "B", home_win_pct: pct, home_actual: 0, away_actual: 0, home_projected: hp, away_projected: ap, lineup: h,
});

describe("quiet lineup edit history rewrite", () => {
  const lu = { h: [["p1", "One", 10, 0, ""], ["p2", "Two", 8, 0, ""]] as never, a: [["q1", "Q", 15, 0, ""]] as never };

  it("swaps the players so no lineup move shows between readings", () => {
    const rows = [row("r1", 55, 110, 105, lu), row("r2", 56, 111, 105, lu)];
    const out = rewriteForQuietEdit(rows, "A", ["p2"], [["p9", "Nine", 14, 3, ""]]);
    expect(out).toHaveLength(2);
    for (const p of out) {
      expect(p.lineup!.h.map((m) => m[0]).sort()).toEqual(["p1", "p9"]);
      expect(p.lineup!.a).toEqual(lu.a);
    }
    expect(out[0]!.home_projected).toBe(116);
    expect(out[0]!.home_actual).toBe(3);
    expect(out[0]!.home_win_pct).toBeGreaterThan(55);
  });

  it("edits the away side when the team is away", () => {
    const rows = [row("r1", 60, 110, 100, lu)];
    const out = rewriteForQuietEdit(rows, "B", ["q1"], [["q2", "Q2", 5, 0, ""]]);
    expect(out[0]!.away_projected).toBe(90);
    expect(out[0]!.lineup!.a.map((m) => m[0])).toEqual(["q2"]);
    expect(out[0]!.home_win_pct).toBeGreaterThan(60);
  });

  it("leaves readings that already have the new lineup alone", () => {
    const done = { h: [["p1", "One", 10, 0, ""], ["p9", "Nine", 14, 3, ""]] as never, a: lu.a };
    expect(rewriteForQuietEdit([row("r1", 50, 100, 100, done)], "A", ["p2"], [["p9", "Nine", 14, 3, ""]])).toEqual([]);
  });

  it("reads the curve's spread back out of a reading", () => {
    const sd = 20;
    const pct = Math.round(normalCdf(10 / sd) * 100);
    expect(spreadOf(pct, 10)).toBeGreaterThan(17);
    expect(spreadOf(pct, 10)).toBeLessThan(23);
    expect(spreadOf(50, 0)).toBeNull();
  });
});
