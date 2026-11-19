import { describe, expect, it } from "vitest";
import { buildMock, fantasyCapital, monthKey, monthLabel, rateClass, rosterNeeds, tankRead, teamNeeds, tierOf, type ClassPick, type MockTeam, type ScoutProspect } from "../src/lib/scouting";
import type { Incumbent } from "../src/lib/pro-draft";

const teams: MockTeam[] = Array.from({ length: 8 }, (_, i) => ({ code: `T${i}`, name: `Team ${i}`, logo: "", winPct: i / 10, diff: 0 }));
const POS = ["QB", "EDGE", "WR", "OT", "RB", "CB", "QB", "WR", "TE", "DT"];
const prospects = (n = 40): ScoutProspect[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, rank: i + 1, name: `Prospect ${i + 1}`, pos: POS[i % POS.length]!, school: "U", athleteId: null, grade: null, size: "", headshot: null }));
const inc = (rows: [string, number][]): Incumbent[] => rows.map(([pos, posRank], i) => ({ id: `i${i}`, name: `Vet ${pos}${posRank}`, pos, posRank }));

describe("monthly mock", () => {
  it("drafts worst team first and never repeats a player", () => {
    const m = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    expect(m.picks).toHaveLength(24);
    expect(m.picks[0]!.team.code).toBe("T0");
    expect(m.picks[8]!.team.code).toBe("T0");
    expect(new Set(m.picks.map((p) => p.prospect.id)).size).toBe(24);
  });
  it("a team with a top quarterback passes on one; a team without takes him", () => {
    const set = new Map<string, Incumbent[]>([["T0", inc([["QB", 3]])]]);
    const withQb = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: set })!;
    expect(withQb.picks[0]!.prospect.pos).not.toBe("QB");
    expect(withQb.picks[0]!.reason).toContain("Passes on Prospect 1");
    const without = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    expect(without.picks[0]!.prospect.name).toBe("Prospect 1");
  });
  it("is the same every time for the same inputs, and tracks movement between editions", () => {
    const a = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    const b = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    expect(a.picks.map((p) => p.prospect.id)).toEqual(b.picks.map((p) => p.prospect.id));
    const moved = prospects().map((p) => (p.id === "p20" ? { ...p, rank: 2.5 } : p));
    const next = buildMock({ sport: "nfl", year: 2027, month: "2026-12", builtAt: "x", teams, prospects: moved, rosters: new Map(), previous: a })!;
    expect(next.risers[0]).toMatchObject({ id: "p20" });
    expect(next.risers[0]!.to).toBeLessThan(next.risers[0]!.from);
  });
  it("rookie list keeps only fantasy positions, in order", () => {
    const m = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map() })!;
    expect(m.rookies.every((r) => ["QB", "RB", "WR", "TE"].includes(r.pos))).toBe(true);
    expect(m.rookies[0]!.score).toBeGreaterThanOrEqual(m.rookies[1]!.score);
  });
  it("needs a board at least as deep as the league", () => {
    expect(buildMock({ sport: "nba", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(5), rosters: new Map() })).toBeNull();
    expect(teamNeeds("nba", inc([["QB", 40]]))).toEqual({});
  });
});

describe("class rating", () => {
  const cls = (skillAt: number[]): ClassPick[] => Array.from({ length: 64 }, (_, i) => ({ overall: i + 1, pos: skillAt.includes(i + 1) ? (i % 2 ? "WR" : "RB") : "EDGE", grade: null }));
  const past = [{ year: 2026, picks: cls([8, 12, 20, 30, 40, 50]) }, { year: 2025, picks: cls([10, 14, 22, 33, 41, 55]) }];
  it("more early skill players = a stronger class", () => {
    const strong = rateClass("nfl", cls([1, 2, 4, 6, 9, 12, 15, 20, 28]), past)!;
    expect(strong.basis).toBe("capital");
    expect(strong.tier).toBe("Elite");
    expect(strong.positions.find((p) => p.pos === "WR")!.count).toBeGreaterThan(0);
    const weak = rateClass("nfl", cls([30, 45, 60]), past)!;
    expect(weak.tier).toBe("Weak");
    expect(fantasyCapital("nfl", cls([1]))).toBeGreaterThan(fantasyCapital("nfl", cls([40])));
  });
  it("uses grades when both sides have them, and says nothing when it can't compare", () => {
    const graded = (g: number): ClassPick[] => Array.from({ length: 14 }, (_, i) => ({ overall: i + 1, pos: "G", grade: g - i * 0.5 }));
    const r = rateClass("nba", graded(96), [{ year: 2026, picks: graded(92) }, { year: 2025, picks: graded(93) }])!;
    expect(r.basis).toBe("grades");
    expect(r.index).toBeGreaterThan(110);
    expect(rateClass("nba", cls([1]), past)).toBeNull();
    expect(rateClass("nfl", cls([1]), [])).toBeNull();
    expect([tierOf(112), tierOf(104), tierOf(96), tierOf(88), tierOf(70)]).toEqual(["Elite", "Strong", "Average", "Thin", "Weak"]);
  });
});

describe("tank read", () => {
  const base = { teams: 12, futureRank: 9, slot: 2, target: "Prospect 2" };
  it("bottom team with its own first in a strong class", () => {
    const r = tankRead({ ...base, tier: "Elite", nowRank: 11, ownsFirst: true });
    expect(r.verdict).toBe("Tanking makes sense");
    expect(r.heat).toBe(90);
    expect(r.lines.join(" ")).toContain("Prospect 2");
  });
  it("no first means nothing to gain; contenders push", () => {
    expect(tankRead({ ...base, tier: "Elite", nowRank: 11, ownsFirst: false }).verdict).toBe("Nothing to gain");
    expect(tankRead({ ...base, tier: "Elite", nowRank: 2, ownsFirst: true }).verdict).toBe("Push to win");
  });
  it("a weak class cools it down; the middle depends on the future", () => {
    expect(tankRead({ ...base, tier: "Weak", nowRank: 12, ownsFirst: true }).verdict).toBe("Hold course");
    expect(tankRead({ ...base, tier: "Strong", nowRank: 6, ownsFirst: true }).verdict).toBe("Lean into the rebuild");
    expect(tankRead({ ...base, tier: "Strong", nowRank: 6, futureRank: 3, ownsFirst: true }).verdict).toBe("Hold course");
    expect(tankRead({ ...base, tier: null, nowRank: 12, ownsFirst: true }).verdict).toBe("Lean into the rebuild");
  });
});

describe("helpers", () => {
  it("roster needs and month names", () => {
    expect(rosterNeeds(inc([["QB", 5], ["RB", 10], ["RB", 20], ["WR", 5], ["WR", 9], ["WR", 30], ["TE", 4]]), false)).toEqual([]);
    expect(rosterNeeds(inc([["QB", 5], ["RB", 10]]), true)).toEqual(["QB", "RB", "WR", "TE"]);
    expect(monthKey(new Date("2026-11-19T09:00:00Z"))).toBe("2026-11");
    expect(monthKey(new Date("2026-12-01T03:00:00Z"))).toBe("2026-11");
    expect(monthLabel("2026-11")).toBe("November 2026");
  });
});

describe("grading the mock", () => {
  it("tags value against the board, wider late", async () => {
    const { pickValue } = await import("../src/lib/scouting");
    expect(pickValue(5, 5).tag).toBe("Fair");
    expect(pickValue(12, 4).tag).toBe("Steal");
    expect(pickValue(5, 12).tag).toBe("Reach");
    expect(pickValue(80, 76).tag).toBe("Fair");
    expect(pickValue(80, 60).tag).toBe("Value");
  });
  it("listed needs steer picks at any position, once per team", async () => {
    const { teamHauls } = await import("../src/lib/scouting");
    const feedNeeds = new Map([["T0", ["EDGE"]]]);
    const m = buildMock({ sport: "nfl", year: 2027, month: "2026-11", builtAt: "x", teams, prospects: prospects(), rosters: new Map([["T0", inc([["QB", 2]])]]), feedNeeds })!;
    expect(m.picks[0]!.prospect.pos).toBe("EDGE");
    expect(m.picks[0]!.need).toBe(true);
    const t0 = m.picks.filter((p) => p.team.code === "T0");
    expect(t0.filter((p) => p.prospect.pos === "EDGE").length).toBe(1);
    const hauls = teamHauls(m);
    expect(hauls).toHaveLength(8);
    expect(hauls.find((h) => h.code === "T0")!.needsFilled).toBeGreaterThanOrEqual(1);
    expect(["A", "B", "C", "D"]).toContain(hauls[0]!.grade);
  });
});
