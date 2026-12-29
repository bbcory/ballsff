import { describe, expect, it } from "vitest";
import type { FiledFact, SeasonLine } from "./contract";
import { legacyCard } from "./legacy-card";

const line = (stats: Record<string, number>, stage = "pro") => ({ season: 2027, stage, team: "A", ab: "A", gp: 17, gs: 17, stats, record: "", finish: "", awards: [], ovr: 85 }) as unknown as SeasonLine;

describe("the legacy card", () => {
  it("is not there before the league", () => {
    expect(legacyCard("nfl", "QB", [], [line({ pyd: 3000 }, "college")])).toBeNull();
  });
  it("early: what is near, only his position's stats, and no record 16 seasons away", () => {
    const c = legacyCard("nfl", "QB", [], [line({ pyd: 4300, ptd: 34, ryd: 900 }), line({ pyd: 4300, ptd: 34, ryd: 900 })])!;
    expect(c.chases.map((x) => x.label)).toEqual(["Passing yards in a season", "10,000 career passing yards", "100 career passing TDs"]);
    expect(c.chases[1]).toEqual({ label: "10,000 career passing yards", have: 8600, goal: 10000, note: "1,400 to go" });
    // (Two seasons in: too far off to name the deeds.)
    expect(c.close).toContain("years of big ones");
  });
  it("late: the career record once he is past a third of it", () => {
    const c = legacyCard("nba", "PG", [], Array.from({ length: 8 }, () => line({ pts: 2000, ast: 800, stl: 100 })))!;
    expect(c.chases.map((x) => x.label)).toContain("Career assists");
    expect(c.chases.map((x) => x.label)).toContain("Career points");
  });
  it("says what is missing as deeds", () => {
    const facts = Array.from({ length: 8 }, (_, i) => ({ k: "allpro", s: 2027 + i })) as unknown as FiledFact[];
    expect(legacyCard("nfl", "QB", facts.slice(0, 7), [line({ pyd: 4000 })])!.close).toMatch(/^(One|A) .*would make it close\.$/);
  });
  it("chases nothing once he has retired", () => {
    const c = legacyCard("nba", "PG", [{ k: "retire" }] as unknown as FiledFact[], [line({ pts: 44, ast: 20 })])!;
    expect(c.chases).toEqual([]);
    expect(c.close).toBeUndefined();
  });
});
