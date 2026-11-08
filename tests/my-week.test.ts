import { describe, expect, it } from "vitest";
import { easternMidnightUtc, favoriteResults, lastWeekWindow, lineupNotes, summarizePacks, summarizePoints, weekHeadline, windowLabel } from "../src/lib/my-week";

describe("lastWeekWindow", () => {
  it("is the last finished Tuesday–Monday week (Eastern)", () => {
    // Sunday Nov 8 2026, noon ET → week of Tue Oct 27 – Mon Nov 2
    expect(lastWeekWindow(new Date("2026-11-08T17:00:00Z"))).toEqual({ start: "2026-10-27", end: "2026-11-02" });
    // Tuesday Nov 10 2026 at 1 AM ET → the week that just ended
    expect(lastWeekWindow(new Date("2026-11-10T06:00:00Z"))).toEqual({ start: "2026-11-03", end: "2026-11-09" });
    // Monday 11 PM ET is still the same week
    expect(lastWeekWindow(new Date("2026-11-10T04:00:00Z"))).toEqual({ start: "2026-10-27", end: "2026-11-02" });
  });
  it("finds Eastern midnight in daylight and standard time", () => {
    expect(easternMidnightUtc("2026-10-27")).toBe("2026-10-27T04:00:00.000Z");
    expect(easternMidnightUtc("2026-11-03")).toBe("2026-11-03T05:00:00.000Z");
  });
  it("labels across months", () => {
    expect(windowLabel({ start: "2026-10-27", end: "2026-11-02" })).toBe("Oct 27 – Nov 2");
    expect(windowLabel({ start: "2026-11-03", end: "2026-11-09" })).toBe("Nov 3 – 9");
  });
});

describe("summarizePoints", () => {
  it("splits earned and spent and groups sources", () => {
    const s = summarizePoints([
      { amount: 50, ref_type: "points_daily" },
      { amount: 25, ref_type: "points_streak" },
      { amount: 200, ref_type: "points_challenge" },
      { amount: -300, ref_type: "pack" },
      { amount: 10, ref_type: "mystery" },
    ]);
    expect(s.earned).toBe(285);
    expect(s.spent).toBe(300);
    expect(s.buckets.map((b) => b.bucket)).toEqual(["challenges", "check_ins", "other"]);
    expect(s.buckets[1]!.amount).toBe(75);
  });
});

describe("summarizePacks", () => {
  it("counts packs and picks the rarest pull", () => {
    const s = summarizePacks([
      { results: { cards: [{ finish: "base" }, { finish: "holo", duplicate: true }, { finish: "ice", print_run: 99 }] } },
      { results: { cards: [{ finish: "molten", print_run: 10 }, { finish: "base" }] } },
      { results: {} },
    ]);
    expect(s.packs).toBe(2);
    expect(s.cards).toBe(5);
    expect(s.newCards).toBe(4);
    expect(s.best?.finish).toBe("molten");
    expect(s.finishes.map((f) => f.finish)).toEqual(["molten", "ice", "holo"]);
  });
  it("has no best pull when everything was base", () => {
    expect(summarizePacks([{ results: { cards: [{ finish: "base" }] } }]).best).toBeNull();
  });
});

describe("favoriteResults", () => {
  it("records wins and losses for favorite teams only", () => {
    const g = (id: string, date: string, h: string, hs: number, a: string, as: number, status = "post") => ({
      sport: "nfl", externalId: id, gameDate: date, status, home: { code: h, score: hs }, away: { code: a, score: as },
    });
    const r = favoriteResults(
      [g("1", "2026-11-01", "KC", 27, "BUF", 20), g("2", "2026-11-02", "DEN", 30, "KC", 10), g("3", "2026-11-02", "NE", 3, "NYJ", 0), g("4", "2026-11-03", "KC", 0, "LV", 0, "pre")],
      { nfl: ["KC"] },
    );
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ code: "KC", wins: 1, losses: 1 });
    expect(r[0]!.games.map((x) => x.result)).toEqual(["W", "L"]);
  });
});

describe("lineupNotes", () => {
  const slots = [
    { slot: "QB", player: { id: "a", name: "QB One", points: 24.4 } },
    { slot: "WR", player: { id: "b", name: "WR Cold", points: 2 } },
    { slot: "BN", player: { id: "c", name: "Bench Hot", points: 19 } },
  ];
  it("finds the top starter and a bench miss that flips a loss", () => {
    const n = lineupNotes(slots, -10);
    expect(n.top).toEqual({ name: "QB One", points: 24.4 });
    expect(n.benchMiss).toMatchObject({ bench: "Bench Hot", starter: "WR Cold" });
  });
  it("skips the bench note when it wouldn't have changed a loss", () => {
    expect(lineupNotes(slots, -30).benchMiss).toBeNull();
  });
});

describe("weekHeadline", () => {
  it("joins the parts plainly", () => {
    expect(weekHeadline({ fantasy: [{ result: "W" }, { result: "L" }, { result: "W" }], teams: [{ wins: 1, losses: 0 }], points: 1240, best: { finish: "molten" }, stubs: 0 }))
      .toBe("2–1 in fantasy, your teams went 1–0, 1,240 BB Points and a Molten pull.");
    expect(weekHeadline({ fantasy: [], teams: [], points: 0, best: null, stubs: 0 })).toBe("A quiet week.");
  });
});
