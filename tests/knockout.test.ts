import { describe, expect, it } from "vitest";
import { chopPlan, chopZones, DEFAULT_KNOCKOUT, knockoutBidOk, normalizeKnockout, pickEliminated } from "../src/lib/knockout";
import { knockoutGuide } from "../src/lib/knockout-guide";

const e = (teamId: string, points: number, bestStarter = 10, bench = 5, seasonPoints = 100) => ({ teamId, points, bestStarter, bench, seasonPoints });

describe("knockout rules", () => {
  it("18 teams: one cut per week, Weeks 1-16, two finalists in Week 17", () => {
    const plan = chopPlan(18, DEFAULT_KNOCKOUT);
    for (let w = 1; w <= 16; w++) expect(plan.get(w)).toBe(1);
    expect(plan.get(17)).toBe(0);
  });
  it("12 teams: spare weeks become no-cut weeks at the start", () => {
    const plan = chopPlan(12, DEFAULT_KNOCKOUT);
    expect(plan.get(6)).toBe(0);
    expect(plan.get(7)).toBe(1);
    expect([...plan.values()].reduce((a, b) => a + b, 0)).toBe(10);
  });
  it("too few weeks doubles up the earliest cuts", () => {
    const plan = chopPlan(18, normalizeKnockout({ finalWeek: 14, graceWeeks: 1 }));
    expect([...plan.values()].reduce((a, b) => a + b, 0)).toBe(16);
    expect(plan.get(2)).toBe(2);
    expect(plan.get(13)).toBe(1);
  });
  it("the lowest score is knocked out, with its margin below safety", () => {
    const [out] = pickEliminated([e("a", 120), e("b", 88.5), e("c", 95)], 1);
    expect(out!.teamId).toBe("b");
    expect(out!.margin).toBe(6.5);
  });
  it("tie for last: higher best starter survives, then bench, then season points", () => {
    expect(pickEliminated([e("a", 90, 30), e("b", 90, 25)], 1)[0]!.teamId).toBe("b");
    expect(pickEliminated([e("a", 90, 25, 4), e("b", 90, 25, 9)], 1)[0]!.teamId).toBe("a");
    expect(pickEliminated([e("a", 90, 25, 9, 800), e("b", 90, 25, 9, 700)], 1)[0]!.teamId).toBe("b");
  });
  it("trades off and $0 bids allowed by default; $0 bids blocked when turned off", () => {
    expect(DEFAULT_KNOCKOUT.tradesAllowed).toBe(false);
    expect(knockoutBidOk(0, 1000, DEFAULT_KNOCKOUT)).toBe(true);
    expect(knockoutBidOk(0, 1000, { ...DEFAULT_KNOCKOUT, zeroBids: false })).toBe(false);
  });
  it("board zones mark the cut and the three teams above it", () => {
    expect(chopZones(6, 1)).toEqual(["safe", "safe", "danger", "danger", "danger", "cut"]);
  });
  it("guide reflects league settings", () => {
    const pages = knockoutGuide(DEFAULT_KNOCKOUT, { teamCount: 12, faab: 1000, bench: 3 });
    expect(pages).toHaveLength(5);
    expect(pages[0]!.points.join(" ")).toContain("Week 7");
    expect(pages[2]!.lead).toContain("$1000");
  });
});
