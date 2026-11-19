import { describe, expect, it } from "vitest";
import { dailyPickValue, dailyProjectValue, dailyRookieOrder, dailyTeamOutlook, dailyWindows, overallOf } from "../src/lib/hoops-dynasty";
import { nextSeasonStart } from "../src/lib/daily-feeds.server";
import { dailyDraftClass } from "../src/lib/dynasty-season.server";

describe("daily dynasty picks", () => {
  it("a pick is worth the rookie expected at its slot, discounted by year", () => {
    const rookies = [60, 50, 40, 30];
    expect(dailyPickValue(rookies, 1, 0)).toBe(60);
    expect(dailyPickValue(rookies, 3, 0)).toBe(40);
    expect(dailyPickValue(rookies, 1, 1)).toBeCloseTo(51.6, 1);
    expect(dailyPickValue(rookies, 6, 0)).toBeLessThan(30);
    expect(overallOf(2, 3, 10)).toBe(13);
  });
});

describe("daily rookie order", () => {
  const standings = ["a", "b", "c", "d", "e", "f"]; // best first
  const pf = new Map([["a", 900], ["b", 880], ["c", 700], ["d", 820], ["e", 600], ["f", 750]]);
  it("reverse standings: non-playoff worst first, then playoff teams by finish", () => {
    const { order } = dailyRookieOrder({ mode: "reverse", standingsBestFirst: standings, playoffIds: ["a", "b", "c", "d"], pointsFor: pf, championId: "a", runnerUpId: "b" });
    expect(order.slice(0, 2)).toEqual(["f", "e"]);
    expect(order.slice(-2)).toEqual(["b", "a"]);
  });
  it("points: lowest points among non-playoff teams first; max_pf falls back with a note", () => {
    const r = dailyRookieOrder({ mode: "max_pf", standingsBestFirst: standings, playoffIds: ["a", "b", "c", "d"], pointsFor: pf });
    expect(r.order.slice(0, 2)).toEqual(["e", "f"]);
    expect(r.note).toBeTruthy();
  });
  it("lottery is the same draw every time for the same league and class", () => {
    const go = () => dailyRookieOrder({ mode: "lottery", standingsBestFirst: standings, playoffIds: ["a", "b"], pointsFor: pf, lottery: { seed: "league-1:2027", topWeight: 3 } }).order;
    expect(go()).toEqual(go());
    expect(new Set(go().slice(0, 4))).toEqual(new Set(["c", "d", "e", "f"]));
  });
  it("manual keeps the commissioner's order", () => {
    expect(dailyRookieOrder({ mode: "manual", standingsBestFirst: standings, playoffIds: [], pointsFor: pf, manual: ["c", "a"] }).order.slice(0, 2)).toEqual(["c", "a"]);
  });
});

describe("daily team windows", () => {
  it("old strong roster with no picks reads win-now; young roster with picks reads rebuild-ish", () => {
    const w = dailyWindows("nba", [
      { teamId: "old", players: [{ value: 90, age: 31 }, { value: 80, age: 32 }], pickValue: 5 },
      { teamId: "young", players: [{ value: 30, age: 21 }, { value: 25, age: 22 }], pickValue: 120 },
    ]);
    expect(w.get("old")!.window).toBe("contend");
    expect(["retool", "rebuild"]).toContain(w.get("young")!.window);
  });
});

describe("daily season rollover dates", () => {
  it("next season opens at the sport's real opening week (a Monday)", () => {
    expect(nextSeasonStart("nba", "2027-06-20")).toBe("2027-10-18");
    expect(nextSeasonStart("nba", "2026-10-01")).toBe("2026-10-19");
    expect(nextSeasonStart("mlb", "2027-11-02")).toBe("2028-03-27");
    expect(new Date(`${nextSeasonStart("nhl", "2027-07-01")}T12:00:00Z`).getUTCDay()).toBe(1);
  });
  it("pick log numbers map to the class they belong to", () => {
    expect(dailyDraftClass(5, 2026)).toBe(2026);
    expect(dailyDraftClass(10_000 * (2026 - 2025) + 3, 2026)).toBe(2027);
  });
});

describe("daily dynasty outlook", () => {
  it("young players grow, prime holds, vets slide (steeper later)", () => {
    expect(dailyProjectValue(50, "nba", 21, 2)).toBeGreaterThan(50);
    expect(dailyProjectValue(50, "nba", 26, 2)).toBe(50);
    expect(dailyProjectValue(50, "nba", 31, 2)).toBeLessThan(45);
    expect(dailyProjectValue(50, "nba", 34, 1)).toBeLessThan(dailyProjectValue(50, "nba", 30, 1));
  });
  it("a young core projects up two years out; an old core projects down", () => {
    const young = dailyTeamOutlook([1, 2, 3, 4, 5].map((i) => ({ id: `y${i}`, name: "Y", position: "G", age: 21, value: 40 })), [], "nba", 5, 2027);
    const old = dailyTeamOutlook([1, 2, 3, 4, 5].map((i) => ({ id: `o${i}`, name: "O", position: "G", age: 32, value: 40 })), [], "nba", 5, 2027);
    expect(young.value2028).toBeGreaterThan(young.nowValue);
    expect(old.value2028).toBeLessThan(old.nowValue);
    expect(old.aging.length).toBeGreaterThan(0);
    expect(young.trend).toBeGreaterThan(0);
  });
});
