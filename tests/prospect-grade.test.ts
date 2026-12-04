import { describe, expect, it } from "vitest";
import { ageScore, gradeClass, letterAt, outlookScore, type GradeInput } from "../src/lib/prospect-grade";

const wr = (id: string, yds: number, grade: number, o: Partial<GradeInput> = {}): GradeInput => ({
  id, group: "WR", season: { title: "", seasonLabel: "2026", labels: ["REC", "YDS", "TD"], values: [String(Math.round(yds / 14)), yds.toLocaleString("en-US"), String(Math.round(yds / 110))] },
  charting: { rec_grades_offense: grade, rec_yprr: grade / 30 }, classYear: "Junior", age: "", boardRank: null, tier: null, ...o,
});
const field = Array.from({ length: 30 }, (_, i) => wr(`p${i}`, 300 + i * 30, 55 + i));

describe("prospect grade", () => {
  it("scores outside opinion and age the way the plan says", () => {
    expect(outlookScore(1, null)).toBe(100);
    expect(outlookScore(50, null)).toBe(70.6);
    expect(outlookScore(null, "blue_chip")).toBe(92);
    expect(outlookScore(null, "unknown")).toBe(55);
    expect(outlookScore(null, null)).toBe(55);
    expect(ageScore("Senior", "20")).toBe(100);
    expect(ageScore("Junior", "")).toBe(80);
    expect(ageScore("Senior", "")).toBe(50);
    expect(letterAt(0, 400)).toBe("A+");
    expect(letterAt(399, 400)).toBe("D");
  });
  it("puts the consensus top player first, and lets production separate the rest", () => {
    const star = wr("star", 1572, 92, { boardRank: 1 });
    const g = gradeClass([...field, star]);
    expect(g.get("star")!.rank).toBe(1);
    expect(g.get("star")!.letter).toBe("A+");
    expect(g.get("star")!.parts.outlook).toBe(100);
    // Among players nobody ranks, the better season and better play grade higher.
    expect(g.get("p29")!.rank).toBeLessThan(g.get("p10")!.rank);
    expect(g.get("p29")!.score).toBeGreaterThan(g.get("p0")!.score);
    expect(g.get("p0")!.posRank).toBe(31);
    // The parts are ours, 0 to 100.
    expect(g.get("p29")!.parts.production).toBeGreaterThan(90);
    expect(g.get("p0")!.parts.onField).toBeLessThan(10);
  });
  it("a board player with a quiet year still outranks an unranked average one, but not a far better one", () => {
    const g = gradeClass([...field, wr("board40", 420, 60, { boardRank: 40 })]);
    expect(g.get("board40")!.rank).toBeLessThan(g.get("p8")!.rank);
    expect(g.get("p29")!.rank).toBeLessThan(g.get("board40")!.rank);
  });
  it("never counts a missing part as zero, and gives no grade with nothing to go on", () => {
    const noStats: GradeInput = { id: "ns", group: "WR", season: null, charting: { rec_grades_offense: 84, rec_yprr: 2.8 }, classYear: "Junior", age: "", boardRank: null, tier: null };
    const nothing: GradeInput = { id: "zip", group: "WR", season: null, charting: null, classYear: "Senior", age: "", boardRank: null, tier: null };
    const onlyBoard: GradeInput = { ...nothing, id: "ob", boardRank: 5 };
    const g = gradeClass([...field, noStats, nothing, onlyBoard]);
    expect(g.has("zip")).toBe(false);
    expect(g.get("ns")!.parts.production).toBeNull();
    expect(g.get("ns")!.score).toBeGreaterThan(g.get("p15")!.score);
    expect(g.get("ob")!.rank).toBeLessThanOrEqual(3);
    // Same inputs, same grades.
    expect([...gradeClass([...field, noStats]).entries()]).toEqual([...gradeClass([...field, noStats]).entries()]);
  });
});
