import { describe, expect, it } from "vitest";
import { earnedSince, goalStatus, periodStarts, pointsReasonLabel } from "@/lib/points";

describe("BB Points labels", () => {
  it("names known reasons in plain words", () => {
    expect(pointsReasonLabel("fantasy_checkin")).toBe("Weekly league check-in");
    expect(pointsReasonLabel("stub_log")).toBe("Logged a game in Stubs");
    expect(pointsReasonLabel("mini_pick3")).toBe("Mini game");
  });
  it("keeps human reasons and tidies unknown codes", () => {
    expect(pointsReasonLabel("Superlative: Top Dog")).toBe("Superlative: Top Dog");
    expect(pointsReasonLabel("some_new_thing")).toBe("Some new thing");
  });
});

describe("weekly goals", () => {
  // Thursday 2026-11-05 15:00 ET (20:00Z) — the fantasy week began Tuesday 11-03.
  const now = Date.parse("2026-11-05T20:00:00Z");
  it("finds today and the Tuesday week start in Eastern time", () => {
    const p = periodStarts(now);
    expect(new Date(p.day).toISOString()).toBe("2026-11-05T05:00:00.000Z");
    expect(new Date(p.week).toISOString()).toBe("2026-11-03T05:00:00.000Z");
  });
  it("marks goals done only inside their period", () => {
    const g = goalStatus([
      { amount: 15, reason: "fantasy_checkin", at: "2026-11-04T12:00:00Z" },
      { amount: 5, reason: "scores_checkin", at: "2026-11-04T12:00:00Z" },
      { amount: 10, reason: "fantasy_moves", at: "2026-11-02T12:00:00Z" },
    ], now);
    const done = Object.fromEntries(g.map((x) => [x.key, x.done]));
    expect(done["checkin"]).toBe(true);
    expect(done["scores"]).toBe(false); // yesterday
    expect(done["moves"]).toBe(false); // last week
  });
  it("counts only earnings", () => {
    expect(earnedSince([{ amount: 15, reason: "a", at: "2026-11-05T19:00:00Z" }, { amount: -50, reason: "shop", at: "2026-11-05T19:00:00Z" }], now - 3600_000 * 2)).toBe(15);
  });
});
