import { describe, expect, it } from "vitest";
import { luckLabel, ordinal, powerScores, powerWeights, scheduleMetrics, type PowerInput } from "./power-score";

const team = (id: string, o: Partial<PowerInput>): PowerInput => ({ id, winPct: 0.5, strength: 120, ppg: 120, recent: 120, rating: 120, allPlay: 0.5, projWinPct: 0.5, ...o });

describe("power weights", () => {
  it("always sum to 1 and shift toward the record as games pile up", () => {
    for (const s of [0, 0.5, 1, 2]) {
      const w = powerWeights(s);
      expect(w.rating + w.resume + w.outlook + w.form).toBeCloseTo(1, 9);
    }
    expect(powerWeights(1).resume).toBeGreaterThan(powerWeights(0).resume);
    expect(powerWeights(1).rating).toBeLessThan(powerWeights(0).rating);
  });
});

describe("power scores", () => {
  it("a strong team with an unlucky record still ranks above a lucky weak one", () => {
    const strong = team("strong", { winPct: 4 / 9, allPlay: 0.68, rating: 135, recent: 136, projWinPct: 0.55 });
    const lucky = team("lucky", { winPct: 6 / 9, allPlay: 0.42, rating: 112, recent: 110, projWinPct: 0.58 });
    const mid = [1, 2, 3, 4].map((i) => team(`m${i}`, {}));
    const order = powerScores([lucky, strong, ...mid], 9).map((s) => s.id);
    expect(order.indexOf("strong")).toBeLessThan(order.indexOf("lucky"));
  });
  it("record matters: same team quality, better record ranks higher", () => {
    const a = team("a", { winPct: 0.8, allPlay: 0.6, projWinPct: 0.7 });
    const b = team("b", { winPct: 0.4, allPlay: 0.6, projWinPct: 0.45 });
    expect(powerScores([b, a], 8)[0]!.id).toBe("a");
  });
  it("a harder remaining schedule (lower projected win %) costs a team", () => {
    const easy = team("easy", { projWinPct: 0.6 });
    const hard = team("hard", { projWinPct: 0.45 });
    expect(powerScores([hard, easy], 8)[0]!.id).toBe("easy");
  });
  it("is stable on ties and never NaN on a flat league", () => {
    const s = powerScores([team("a", {}), team("b", {})], 0);
    expect(s.every((x) => Number.isFinite(x.score))).toBe(true);
  });
});

describe("schedule metrics", () => {
  // 4 teams, 3 finished weeks, 2 to go. A scores big but loses to whoever is hot that week.
  const scores: Record<string, number[]> = { A: [130, 128, 132], B: [131, 100, 95], C: [90, 129, 96], D: [95, 97, 133] };
  const games = [
    { week: 1, a: "A", b: "B" }, { week: 1, a: "C", b: "D" },
    { week: 2, a: "A", b: "C" }, { week: 2, a: "B", b: "D" },
    { week: 3, a: "A", b: "D" }, { week: 3, a: "B", b: "C" },
    { week: 4, a: "A", b: "B" }, { week: 4, a: "C", b: "D" },
    { week: 5, a: "A", b: "C" }, { week: 5, a: "B", b: "D" },
  ];
  const scoreOf = (t: string, w: number) => scores[t]?.[w - 1] ?? 0;
  const rating: Record<string, number> = { A: 130, B: 110, C: 105, D: 108 };
  const m = scheduleMetrics({ ids: ["A", "B", "C", "D"], games, scoreOf, ratingOf: (id) => rating[id]!, last: 3, week: 4, regularWeeks: 5 });

  it("finds the unlucky team: 0 wins, but 2 expected", () => {
    const a = m.get("A")!;
    expect(a.actualWins).toBe(0);
    expect(a.expectedWins).toBeCloseTo(2, 2);
    expect(a.luck).toBeLessThanOrEqual(-2);
    expect(luckLabel(a.luck)).toBe("very unlucky");
  });
  it("opponents' over-average scoring against a team is measured", () => {
    expect(m.get("A")!.oppOver).toBeGreaterThan(15);
  });
  it("rest-of-season schedule averages every remaining opponent", () => {
    // A faces B (110) and C (105).
    expect(m.get("A")!.sosRest).toBeCloseTo(107.5, 1);
    expect(m.get("A")!.restGames).toBe(2);
  });
  it("luck sums to zero across the league", () => {
    const total = [...m.values()].reduce((n, r) => n + r.luck, 0);
    expect(Math.abs(total)).toBeLessThan(0.05);
  });
});

describe("ordinal", () => {
  it("formats", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"]);
  });
});
