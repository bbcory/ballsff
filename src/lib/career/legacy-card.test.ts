import { describe, expect, it } from "vitest";
import type { FiledFact, SeasonLine } from "./contract";
import { legacyCard } from "./legacy-card";

const line = (stats: Record<string, number>, stage = "pro") => ({ season: 2027, stage, team: "A", ab: "A", gp: 17, gs: 17, stats, record: "", finish: "", awards: [], ovr: 85 }) as unknown as SeasonLine;

describe("the legacy card", () => {
  it("is not there before the league", () => {
    expect(legacyCard("nfl", [], [line({ pyd: 3000 }, "college")])).toBeNull();
  });
  it("counts how far a record is at his pace, and what is still missing", () => {
    const facts = [{ k: "allstar", s: 2027 }] as unknown as FiledFact[];
    const c = legacyCard("nfl", facts, [line({ pyd: 5000, ptd: 40 }), line({ pyd: 5000, ptd: 40 })])!;
    const yds = c.chases.find((x) => x.label === "Passing yards")!;
    expect(yds).toEqual({ label: "Passing yards", have: 10000, record: 89214, left: 79214, seasons: 16 });
    expect(c.won).toEqual([{ t: "All-star seasons", n: 1 }]);
    expect(c.missing).toContain("An MVP: +18");
    expect(c.vote).toBeLessThan(80);
  });
  it("reads basketball's numbers", () => {
    expect(legacyCard("nba", [], [line({ pts: 2000, reb: 500, ast: 600 })])!.chases[0]!.label).toBe("Points");
  });
});
