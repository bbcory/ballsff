import { describe, expect, it } from "vitest";
import {
  cardSeason,
  dropPhase,
  editionStyle,
  gameXp,
  isPrimetime,
  milestoneFor,
  momentBonus,
  momentRarity,
  ownedBeforeGame,
  ownedEditions,
  pickMoments,
  seasonLabel,
  slateSettled,
  tierFor,
  tierProgress,
  timeLeft,
  TIER_XP,
} from "@/lib/cards";

describe("tiers", () => {
  it("climbs through all 8 tiers in order", () => {
    expect(tierFor(0)).toBe("base");
    expect(tierFor(199.9)).toBe("base");
    expect(tierFor(200)).toBe("bronze");
    expect(tierFor(TIER_XP.gold)).toBe("gold");
    expect(tierFor(5999)).toBe("legend");
    expect(tierFor(99999)).toBe("goat");
  });
  it("reports progress to the next tier", () => {
    const p = tierProgress(375);
    expect(p.tier).toBe("bronze");
    expect(p.next).toBe("silver");
    expect(p.pct).toBeCloseTo(0.5, 5);
    expect(p.toNext).toBe(175);
    expect(tierProgress(7000)).toMatchObject({ tier: "goat", next: null, pct: 1 });
  });
});

describe("game XP", () => {
  it("is the BB Score for a plain NFL game", () => {
    expect(gameXp({ sport: "nfl", bbScore: 64.2, stats: {} })).toEqual({ xp: 64.2, boosts: [], milestone: null });
  });
  it("stacks playoff, primetime and lineup boosts and adds milestones", () => {
    const r = gameXp({
      sport: "nfl", bbScore: 90, stats: { rush_yd: 182 }, seasonType: "postseason",
      startTime: "2027-01-12T01:15:00Z", inLineup: true,
    });
    expect(r.boosts).toEqual(["playoffs", "primetime", "lineup", "milestone"]);
    expect(r.xp).toBe(Math.round((90 * 2 * 1.25 * 1.25 + 100) * 10) / 10);
    expect(r.milestone).toBe("182 rushing yards");
  });
  it("scales NBA games so 82 of them match 17 NFL games", () => {
    const nba = gameXp({ sport: "nba", bbScore: 82, stats: {} }).xp;
    expect(nba).toBeCloseTo(17, 0);
  });
  it("gives nothing for a game without a score", () => {
    expect(gameXp({ sport: "nfl", bbScore: 0, stats: { rush_yd: 200 } }).xp).toBe(0);
  });
});

describe("primetime", () => {
  it("uses 7 PM Eastern for NFL", () => {
    expect(isPrimetime("nfl", "2026-11-09T01:20:00Z")).toBe(true); // 8:20 PM ET Sunday
    expect(isPrimetime("nfl", "2026-11-08T18:00:00Z")).toBe(false); // 1 PM ET
  });
  it("uses national TV for NBA", () => {
    expect(isPrimetime("nba", null, "ESPN")).toBe(true);
    expect(isPrimetime("nba", null, "FanDuel SN SO")).toBe(false);
  });
});

describe("milestones", () => {
  it("finds football and basketball milestones", () => {
    expect(milestoneFor("nfl", { pass_yd: 312, pass_td: 3 })).toBe("312 yards, 3 TDs");
    expect(milestoneFor("nfl", { rec_td: 2, rush_td: 1 })).toBe("3 touchdowns");
    expect(milestoneFor("nba", { pts: 24, reb: 11, ast: 10 })).toBe("Triple-double");
    expect(milestoneFor("nba", { pts: 41 })).toBe("41 points");
    expect(milestoneFor("nba", { pts: 25, reb: 9 })).toBeNull();
  });
});

describe("Moments", () => {
  it("grades rarity from the game itself", () => {
    expect(momentRarity(84, null, 99)).toBeNull();
    expect(momentRarity(86, null, 99)).toBe("highlight");
    expect(momentRarity(81, "Triple-double", 99)).toBe("signature");
    expect(momentRarity(93, null, 95)).toBe("signature");
    expect(momentRarity(93, null, 90)).toBe("historic");
    expect(momentRarity(97.5, null, 99)).toBe("historic");
  });
  it("keeps the best games, one per player, under the cap", () => {
    const picked = pickMoments([
      { athleteId: "a", gameId: "1", score: 88, rarity: "highlight" as const },
      { athleteId: "b", gameId: "2", score: 86, rarity: "signature" as const },
      { athleteId: "a", gameId: "3", score: 95, rarity: "historic" as const },
      { athleteId: "c", gameId: "4", score: 90, rarity: "highlight" as const },
    ], 2);
    expect(picked.map((p) => p.gameId)).toEqual(["3", "2"]);
    expect(pickMoments([], 3)).toEqual([]);
  });
  it("moves through owners-only, open, sold out and closed", () => {
    const now = Date.parse("2026-11-05T12:00:00Z");
    const base = { ownersUntil: "2026-11-05T12:30:00Z", closesAt: "2026-11-06T11:00:00Z", copies: 5 };
    expect(dropPhase({ ...base, claimed: 0 }, now)).toBe("owners");
    expect(dropPhase({ ...base, claimed: 2 }, now + 3_600_000)).toBe("open");
    expect(dropPhase({ ...base, claimed: 5 }, now)).toBe("sold_out");
    expect(dropPhase({ ...base, claimed: 1 }, now + 86_400_000)).toBe("closed");
    expect(timeLeft("2026-11-05T13:41:00Z", now)).toBe("1h 41m");
  });
  it("adds a small flat bonus per owned Moment", () => {
    expect(momentBonus("nfl", ["highlight", "historic"])).toBe(250);
    expect(momentBonus("nba", ["signature"])).toBeCloseTo(20.7, 1);
  });
});

describe("seasons and editions", () => {
  it("maps game dates to starting-year seasons", () => {
    expect(cardSeason("nfl", "2027-01-10")).toBe("2026");
    expect(cardSeason("nfl", "2026-09-10")).toBe("2026");
    expect(cardSeason("nba", "2027-04-01")).toBe("2026");
    expect(cardSeason("nba", "2026-10-25")).toBe("2026");
    expect(seasonLabel("nba", "2026")).toBe("2026-27");
    expect(seasonLabel("nfl", "2026")).toBe("2026");
  });
  it("unlocks one edition per season held, each with its own design", () => {
    expect(ownedEditions("nfl", "2026-11-05T00:00:00Z", new Date("2028-10-01T00:00:00Z"))).toEqual(["2026", "2027", "2028"]);
    expect(editionStyle("2026").name).toBe("Genesis");
    expect(editionStyle("2027").name).not.toBe(editionStyle("2026").name);
    expect(editionStyle("2032").name).toBe("Genesis");
  });
});

describe("job timing", () => {
  it("counts only games that started after the card was bought", () => {
    expect(ownedBeforeGame("2026-11-08T17:00:00Z", { start_time: "2026-11-08T18:00:00Z" }, "2026-11-08")).toBe(true);
    expect(ownedBeforeGame("2026-11-08T18:30:00Z", { start_time: "2026-11-08T18:00:00Z" }, "2026-11-08")).toBe(false);
    expect(ownedBeforeGame("2026-11-08T03:00:00Z", { start_time: null }, "2026-11-08")).toBe(true);
    expect(ownedBeforeGame("2026-11-08T12:00:00Z", undefined, "2026-11-08")).toBe(false);
  });
  it("waits for the whole night to finish before dropping Moments", () => {
    const now = new Date("2026-11-09T06:00:00Z");
    expect(slateSettled([{ status: "post", start_time: "2026-11-09T00:00:00Z" }, { status: "in", start_time: "2026-11-09T02:00:00Z" }], now)).toBe(false);
    expect(slateSettled([{ status: "post", start_time: "2026-11-09T00:00:00Z" }, { status: "pre", start_time: "2026-11-09T03:00:00Z" }], now)).toBe(false);
    expect(slateSettled([{ status: "post", start_time: "2026-11-09T00:00:00Z" }, { status: "pre", start_time: "2026-11-08T22:00:00Z" }], now)).toBe(true);
  });
});
