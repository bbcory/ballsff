import { describe, expect, it } from "vitest";
import { currentStreak, pickWindow, recordLine, settlePick, streakBonusAt, type PickGame } from "../src/lib/live-picks";

const game = (over: Partial<PickGame> = {}): PickGame => ({
  sport: "nfl", status: "in", period: 2, home: { code: "KC", score: 14 }, away: { code: "BUF", score: 10 }, ...over,
});
const pick = (kind: "winner" | "next_score" | "rest_of_way", side: "home" | "away", base_home = 14, base_away = 10) =>
  ({ kind, side, base_home, base_away, created_at: "2026-11-08T18:00:00Z" });
const now = new Date("2026-11-08T19:00:00Z");

describe("pickWindow", () => {
  it("opens winner pre-game and in the first period only", () => {
    expect(pickWindow(game({ status: "pre", period: 0 })).winner.open).toBe(true);
    expect(pickWindow(game({ period: 1 })).winner.open).toBe(true);
    expect(pickWindow(game({ period: 2 })).winner.open).toBe(false);
  });
  it("closes rest of the way at the final period and next score in basketball", () => {
    expect(pickWindow(game({ period: 3 })).rest_of_way.open).toBe(true);
    expect(pickWindow(game({ period: 4 })).rest_of_way.open).toBe(false);
    expect(pickWindow(game({ sport: "nba" })).next_score.open).toBe(false);
    expect(pickWindow(game({ sport: "nhl", period: 3 })).rest_of_way.open).toBe(false);
  });
  it("is closed for finals and other sports", () => {
    expect(pickWindow(game({ status: "post" })).winner.open).toBe(false);
    expect(pickWindow(game({ sport: "golf" })).winner.open).toBe(false);
  });
});

describe("settlePick", () => {
  it("settles next score on the first change", () => {
    expect(settlePick(pick("next_score", "home"), game(), now)).toBeNull();
    expect(settlePick(pick("next_score", "home"), game({ home: { code: "KC", score: 17 } }), now)).toEqual({ status: "won" });
    expect(settlePick(pick("next_score", "home"), game({ away: { code: "BUF", score: 17 } }), now)).toEqual({ status: "lost" });
    expect(settlePick(pick("next_score", "home"), game({ home: { code: "KC", score: 17 }, away: { code: "BUF", score: 13 } }), now)).toEqual({ status: "void" });
    expect(settlePick(pick("next_score", "home"), game({ status: "post" }), now)).toEqual({ status: "void" });
  });
  it("voids a next-score call when the score shows up right after it", () => {
    const soon = new Date("2026-11-08T18:00:30Z");
    expect(settlePick(pick("next_score", "home"), game({ home: { code: "KC", score: 17 } }), soon)).toEqual({ status: "void" });
  });
  it("settles winner and rest of the way at the final", () => {
    const final = game({ status: "post", home: { code: "KC", score: 24 }, away: { code: "BUF", score: 27 } });
    expect(settlePick(pick("winner", "home"), game(), now)).toBeNull();
    expect(settlePick(pick("winner", "away"), final, now)).toEqual({ status: "won" });
    // From 14–10: KC +10, BUF +17
    expect(settlePick(pick("rest_of_way", "away"), final, now)).toEqual({ status: "won" });
    expect(settlePick(pick("rest_of_way", "home"), final, now)).toEqual({ status: "lost" });
    // From 14–17 both added 10: a push.
    expect(settlePick(pick("rest_of_way", "home", 14, 17), final, now)).toEqual({ status: "void" });
    expect(settlePick(pick("winner", "home"), game({ status: "post", home: { code: "KC", score: 20 }, away: { code: "BUF", score: 20 } }), now)).toEqual({ status: "void" });
  });
  it("voids stale calls on games that never finish", () => {
    expect(settlePick(pick("winner", "home"), null, new Date("2026-11-10T12:00:00Z"))).toEqual({ status: "void" });
    expect(settlePick(pick("winner", "home"), null, now)).toBeNull();
  });
});

describe("streaks", () => {
  it("counts correct calls in a row, skipping voids", () => {
    expect(currentStreak(["won", "void", "won", "lost", "won"])).toBe(2);
    expect(streakBonusAt(5)).toBe(25);
    expect(streakBonusAt(6)).toBe(0);
    expect(recordLine(3, 1)).toBe("3–1 · 75%");
  });
});
