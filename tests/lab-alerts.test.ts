import { describe, expect, it } from "vitest";
import { labAlertPlan } from "../src/lib/lab-alerts";
import { espnPlayoffWeeks, normalizePlayoffWeeks, playoffLabel, sleeperPlayoffWeeks } from "../src/lib/lab";

const NOW = Date.parse("2026-11-12T18:00:00Z");
const later = "2026-11-15T18:00:00Z";
const base = {
  season: 2026, week: 11, now: NOW,
  teams: [{ id: "t1", userId: "u1", name: "Sunday League", starters: ["a", "b", "c"], rostered: ["a", "b", "c", "r1"] }],
  risers: [],
};

describe("labAlertPlan", () => {
  it("alerts once per league for starters ruled out before kickoff", () => {
    const status = (id: string) => ({ a: { name: "A Back", out: true, injury: "Out", kickoff: later }, b: { name: "B Wide", out: false, injury: "Questionable", kickoff: later }, c: { name: "C End", out: true, injury: "IR", kickoff: later } } as Record<string, { name: string; out: boolean; injury: string; kickoff: string | null }>)[id] ?? null;
    const plan = labAlertPlan({ ...base, status });
    expect(plan).toHaveLength(1);
    expect(plan[0]!.title).toBe("2 of your starters are out");
    expect(plan[0]!.key).toBe("out:2026:11:t1:a+c");
    expect(plan[0]!.body).toContain("A Back, C End");
  });
  it("skips players whose game has started, byes and next week's games", () => {
    const status = (id: string) => ({ a: { name: "A", out: true, injury: "Out", kickoff: "2026-11-12T17:00:00Z" }, b: { name: "B", out: true, injury: "Out", kickoff: null }, c: { name: "C", out: true, injury: "Out", kickoff: "2026-11-20T18:00:00Z" } } as Record<string, { name: string; out: boolean; injury: string; kickoff: string | null }>)[id] ?? null;
    expect(labAlertPlan({ ...base, status })).toEqual([]);
  });
  it("names a single starter with his status", () => {
    const status = (id: string) => (id === "b" ? { name: "B Wide", out: true, injury: "Out", kickoff: later } : null);
    const [a] = labAlertPlan({ ...base, status });
    expect(a!.title).toBe("B Wide is Out");
    expect(a!.path).toBe("/lab/start-sit");
  });
  it("picks the best riser who isn't rostered in that league", () => {
    const risers = [
      { id: "r1", name: "Taken", pos: "WR", team: "DAL", jump: 12, kind: "targets" as const },
      { id: "r2", name: "Free Guy", pos: "RB", team: "NYJ", jump: 9, kind: "carries" as const },
    ];
    const plan = labAlertPlan({ ...base, status: () => null, risers });
    expect(plan).toHaveLength(1);
    expect(plan[0]!.key).toBe("riser:2026:11:t1");
    expect(plan[0]!.title).toContain("Free Guy");
    expect(plan[0]!.body).toContain("carries");
  });
});

describe("playoff weeks", () => {
  it("cleans lists and falls back to 15–17", () => {
    expect(normalizePlayoffWeeks([16, "15", 15, 99, 0])).toEqual([15, 16]);
    expect(normalizePlayoffWeeks(null)).toEqual([15, 16, 17]);
    expect(normalizePlayoffWeeks([])).toEqual([15, 16, 17]);
  });
  it("reads Sleeper playoff settings", () => {
    expect(sleeperPlayoffWeeks(15, 6, 0)).toEqual([15, 16, 17]);
    expect(sleeperPlayoffWeeks(14, 4, 0)).toEqual([14, 15]);
    expect(sleeperPlayoffWeeks(14, 6, 1)).toEqual([14, 15, 16, 17]);
    expect(sleeperPlayoffWeeks(undefined, 6, 0)).toEqual([15, 16, 17]);
  });
  it("reads ESPN schedule settings", () => {
    expect(espnPlayoffWeeks(14, 4, 1)).toEqual([15, 16]);
    expect(espnPlayoffWeeks(14, 6, 1)).toEqual([15, 16, 17]);
    expect(espnPlayoffWeeks(12, 4, 2)).toEqual([13, 14, 15, 16]);
  });
  it("labels weeks", () => {
    expect(playoffLabel([15, 16, 17])).toBe("Weeks 15–17");
    expect(playoffLabel([14], true)).toBe("Wk 14");
    expect(playoffLabel([13, 15])).toBe("Weeks 13, 15");
    expect(playoffLabel(null, true)).toBe("Wks 15–17");
  });
});
