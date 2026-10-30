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
    expect(goatTier(100)).toBe("Pantheon");
    expect([goatTier(85), goatTier(70), goatTier(50), goatTier(35), goatTier(34.9)]).toEqual(["Immortal", "Dynasty", "Playoff Threat", "The Treadmill", "Cellar Dweller"]);
  });

  it("one season is pulled halfway to a 35% anchor; longevity adds 2.5 per season", () => {
    const res = goatLadder([g(2024, 1, "A", "B", 150, 80)], [], [], []);
    const one = res.find((r) => r.team === "A")!;
    const win = one.categories.find((c) => c.key === "winning")!;
    const raw = win.lines.filter((l) => l.label !== "Sample size").reduce((s, l) => s + l.pts, 0);
    expect(win.pts).toBeCloseTo(8.75 + (raw - 8.75) * 0.5, 0);
    // a winless one-season team is no longer lifted to average
    const loser = res.find((r) => r.team === "B")!.categories.find((c) => c.key === "winning")!;
    expect(loser.pts).toBeLessThan(12.5 / 2 + 0.1);
    expect(one.categories.find((c) => c.key === "longevity")!.pts).toBe(2.5);
    const three = goatLadder([g(2022, 1, "A", "B", 100, 90), g(2023, 1, "A", "B", 100, 90), g(2024, 1, "A", "B", 100, 90)], [], [], []);
    expect(three.find((r) => r.team === "A")!.categories.find((c) => c.key === "longevity")!.pts).toBe(7.5);
  });

  it("hardware has no cap: every ring adds 15 and total can pass 100", () => {
    const games = [2022, 2023, 2024].flatMap((y) => [g(y, 1, "A", "B", 120, 100), g(y, 15, "A", "B", 130, 90, true)]);
    const res = goatLadder(games, [], [], []);
    const a = res.find((r) => r.team === "A")!;
    const hw = a.categories.find((c) => c.key === "hardware")!;
    expect(a.titles).toBe(3);
    expect(hw.lines.find((l) => l.label === "Championships")!.pts).toBe(45);
    expect(hw.pts).toBeCloseTo(hw.lines.reduce((s, l) => s + l.pts, 0), 5);
    expect(hw.pts).toBeGreaterThan(35);
  });
});
