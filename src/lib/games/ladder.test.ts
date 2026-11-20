import { describe, expect, it } from "vitest";
import { LADDER_FLOOR, LADDER_START, LADDER_TIERS, carryOver, expected, rate, rollSeason, seasonDaysLeft, seasonKey, seasonLabel, tierFor, tierProgress, winPays } from "./ladder";

describe("ladder ratings", () => {
  it("even players: winner gains what a new player's K allows, loser drops the same", () => {
    const r = rate({ rating: 1000, played: 0 }, { rating: 1000, played: 0 }, 1);
    expect(r.deltaA).toBe(20);
    expect(r.deltaB).toBe(-20);
  });
  it("settled players move less", () => {
    const r = rate({ rating: 1000, played: 30 }, { rating: 1000, played: 30 }, 1);
    expect(r.deltaA).toBe(12);
  });
  it("beating a much stronger player pays more than beating a weaker one", () => {
    const up = rate({ rating: 1000, played: 30 }, { rating: 1400, played: 30 }, 1).deltaA;
    const down = rate({ rating: 1400, played: 30 }, { rating: 1000, played: 30 }, 1).deltaA;
    expect(up).toBeGreaterThan(down);
    expect(down).toBeGreaterThanOrEqual(1);
  });
  it("ghost matches count at half weight", () => {
    const live = rate({ rating: 1000, played: 30 }, { rating: 1000, played: 30 }, 1).deltaA;
    const ghost = rate({ rating: 1000, played: 30 }, { rating: 1000, played: 30 }, 1, 0.5).deltaA;
    expect(ghost).toBe(live / 2);
  });
  it("a tie between equals moves nobody, and ratings never go under the floor", () => {
    expect(rate({ rating: 1000, played: 30 }, { rating: 1000, played: 30 }, 0.5).deltaA).toBe(0);
    expect(rate({ rating: LADDER_FLOOR, played: 30 }, { rating: 1000, played: 30 }, 0).a).toBe(LADDER_FLOOR);
  });
  it("expected is symmetric", () => {
    expect(expected(1200, 1000) + expected(1000, 1200)).toBeCloseTo(1);
  });
});

describe("ladder tiers", () => {
  it("uses the card materials in order and starts players in Silver", () => {
    expect(LADDER_TIERS.map((t) => t.label)).toEqual(["Bronze", "Silver", "Gold", "Emerald", "Sapphire", "Amethyst", "Diamond", "Eclipse"]);
    expect(tierFor(LADDER_START).key).toBe("silver");
    expect(tierFor(100).key).toBe("bronze");
    expect(tierFor(2000).key).toBe("eclipse");
  });
  it("progress toward the next tier", () => {
    const p = tierProgress(1000);
    expect(p.next?.key).toBe("gold");
    expect(p.toNext).toBe(50);
    expect(p.pct).toBeCloseTo(0.5);
    expect(tierProgress(1800).next).toBeNull();
  });
});

describe("ladder seasons", () => {
  it("season key is the Eastern month", () => {
    expect(seasonKey(Date.parse("2026-12-01T03:00:00Z"))).toBe("2026-11");
    expect(seasonKey(Date.parse("2026-12-01T06:00:00Z"))).toBe("2026-12");
    expect(seasonLabel("2026-11")).toBe("November 2026");
  });
  it("days left counts the last day as 1", () => {
    expect(seasonDaysLeft(Date.parse("2026-11-30T18:00:00Z"))).toBe(1);
    expect(seasonDaysLeft(Date.parse("2026-11-20T18:00:00Z"))).toBe(11);
  });
  it("a new season pulls ratings halfway back and pays the tier once enough matches were played", () => {
    expect(carryOver(1400)).toBe(1200);
    expect(carryOver(800)).toBe(900);
    const rolled = rollSeason({ season: "2026-10", rating: 1400, played: 40, wins: 25, peak: 1420, season_played: 12 }, "2026-11");
    expect(rolled.row.rating).toBe(1200);
    expect(rolled.row.season_played).toBe(0);
    expect(rolled.row.played).toBe(40);
    expect(rolled.closed).toEqual({ season: "2026-10", tier: "amethyst", pay: 500 });
    const few = rollSeason({ season: "2026-10", rating: 1400, played: 3, wins: 3, peak: 1400, season_played: 3 }, "2026-11");
    expect(few.closed).toBeNull();
    const same = rollSeason({ season: "2026-11", rating: 1100, played: 9, wins: 5, peak: 1100, season_played: 9 }, "2026-11");
    expect(same.closed).toBeNull();
    expect(same.row.rating).toBe(1100);
    expect(rollSeason(null, "2026-11").row.rating).toBe(LADDER_START);
  });
});

describe("win pay limits", () => {
  it("first five a day, two against the same person", () => {
    expect(winPays(0, 0, 5, 2)).toBe(true);
    expect(winPays(4, 1, 5, 2)).toBe(true);
    expect(winPays(5, 0, 5, 2)).toBe(false);
    expect(winPays(2, 2, 5, 2)).toBe(false);
  });
});
