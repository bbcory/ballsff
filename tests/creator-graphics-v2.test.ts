import { describe, expect, it } from "vitest";
import { graphicCandidates, graphicConfigSchema, starterConfig, suggestRating, GRAPHIC_TEMPLATES, RATING_SCALES } from "../src/components/creator/graphic-model";
import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel } from "../src/lib/lab-boards";

const player = (id: string, opp: string, week = 14) => ({ id, name: `Player ${id}`, team: "AAA", opp, pos: "WR", injury: "", week, floor: 8, ceiling: 24, value: 70, vor: 70, ppg: 14, playoff: [], why: [] }) as unknown as LabPlayer;
// Ten defenses ranked by WR points allowed: D0 allows the most, D9 the fewest.
const allowed = Array.from({ length: 10 }, (_, i) => ({ team: `D${i}`, pos: "WR", season: 40 - i * 2, last3: 40 - i * 2 }));
const intel = { games: [], allowed, odds: [], weather: [], usage: {}, rostered: {} } as unknown as LabIntel;

describe("Creator graphics v2", () => {
  it("every template has a rating scale", () => {
    for (const t of GRAPHIC_TEMPLATES) expect(RATING_SCALES[t.key]?.labels.length).toBeGreaterThan(0);
  });
  it("Quick create starters are valid saved configs", () => {
    for (const t of GRAPHIC_TEMPLATES) expect(graphicConfigSchema.safeParse(starterConfig(t.key)).success).toBe(true);
    expect(starterConfig("tough").headline).toBe("Sit 'em: tough matchups");
  });
  it("the ranked list layout is a valid saved layout", () => {
    expect(graphicConfigSchema.safeParse({ ...starterConfig("waiver"), layout: "list" }).success).toBe(true);
  });
  it("Sit 'em picks starters facing the stingiest defenses, never the easy ones", () => {
    const picks = graphicCandidates([player("easy", "D0"), player("hard", "D9"), player("bench", "D8", 4)], intel, "tough", 10, "ALL").map((p) => p.id);
    expect(picks).toContain("hard");
    expect(picks).not.toContain("easy");
    expect(picks).not.toContain("bench");
  });
  it("Sit 'em rates the toughest matchup highest: rank 10 of 10 → Must sit (5)", () => {
    expect(suggestRating("tough", { defense: { rank: 10, of: 10 } } as never)).toBe(5);
    expect(suggestRating("tough", { defense: { rank: 1, of: 10 } } as never)).toBe(1);
  });
});
