import { describe, expect, it } from "vitest";
import { goatLadder, goatTier } from "./goat-ladder";
import type { LoreGame } from "./league-lore";

const g = (season: number, week: number, h: string, a: string, hp: number, ap: number, playoff = false): LoreGame => ({ id: `${season}-${week}-${h}-${a}`, season, week, homeId: h, awayId: a, homePts: hp, awayPts: ap, playoff, box: false });

describe("goat ladder", () => {
  const games = [g(2024, 1, "A", "B", 120, 100), g(2024, 2, "A", "B", 120, 100), g(2024, 15, "A", "B", 130, 90, true)];
  const lad = goatLadder(games, [], [], []);

  it("champion earns 15 per ring and ranks first", () => {
    const a = lad.find((r) => r.team === "A")!;
    expect(a.categories.find((c) => c.key === "hardware")!.lines[0]!.pts).toBe(15);
    expect(lad[0]!.team).toBe("A");
  });

  it("dead-last finish costs a visible 3 points", () => {
    expect(lad.find((r) => r.team === "B")!.penalty).toBe(3);
  });

  it("tiers use the published cutoffs", () => {
    expect([goatTier(85), goatTier(70), goatTier(50), goatTier(35), goatTier(34.9)]).toEqual(["Immortal", "Dynasty", "Playoff Threat", "The Treadmill", "Cellar Dweller"]);
  });

  it("one great season is pulled halfway to average; longevity adds 2.5 per season", () => {
    const one = goatLadder([g(2024, 1, "A", "B", 150, 80)], [], [], []).find((r) => r.team === "A")!;
    const win = one.categories.find((c) => c.key === "winning")!;
    const raw = win.lines.filter((l) => l.label !== "Sample size").reduce((s, l) => s + l.pts, 0);
    expect(win.pts).toBeCloseTo(12.5 + (raw - 12.5) * 0.5, 0);
    expect(one.categories.find((c) => c.key === "longevity")!.pts).toBe(2.5);
    const three = goatLadder([g(2022, 1, "A", "B", 100, 90), g(2023, 1, "A", "B", 100, 90), g(2024, 1, "A", "B", 100, 90)], [], [], []);
    expect(three.find((r) => r.team === "A")!.categories.find((c) => c.key === "longevity")!.pts).toBe(7.5);
  });
});
