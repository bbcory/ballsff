import { describe, expect, it } from "vitest";
import { collegeSlots, collegePoolIncludes, collegeKickoffLocked, scoreCollegeStats, normalizeCollegeRules, COLLEGE_DEFAULT_SLOTS, COLLEGE_TEAM_POINTS } from "../src/lib/college-fantasy";
import { canFill, isDailySport, positionFilters } from "../src/lib/fantasy-sports";

describe("college fantasy rules", () => {
  it("persists separate team scoring and rejects nonfinite weights", () => {
    const rules = normalizeCollegeRules({ teamScoring: { win: 5, turnover: NaN, offensive_td: 0 } });
    expect(rules.teamScoring?.win).toBe(5);
    expect(rules.teamScoring?.turnover).toBe(-2);
    expect(rules.teamScoring?.offensive_td).toBe(0);
  });
  it("keeps optional slots inside sixteen assets", () => {
    const slots = collegeSlots([...COLLEGE_DEFAULT_SLOTS, { slot: "SUPERFLEX", count: 1 }, { slot: "TEAM_OFFENSE", count: 1 }]);
    expect(slots.reduce((n, s) => n + s.count, 0)).toBe(16);
    expect(slots.find((s) => s.slot === "BN")?.count).toBe(6);
    expect(collegeSlots([{ slot: "QB", count: 1 }, { slot: "TEAM_OFFENSE", count: 3 }]).find((s) => s.slot === "TEAM_OFFENSE")?.count).toBe(1);
  });
  it("excludes FCS and isolates the optional Power Four pool", () => {
    expect(collegePoolIncludes("fbs", "fcs", "SEC", "1")).toBe(false);
    expect(collegePoolIncludes("power_four", "fbs", "Independent", "87")).toBe(true);
    expect(collegePoolIncludes("power_four", "fbs", "Sun Belt", "1")).toBe(false);
  });
  it("uses college half PPR and scorer-only conversions", () => {
    expect(scoreCollegeStats({ pass_yd: 250, pass_td: 2, pass_int: 1, pass_2pt: 1 })).toBe(16);
    expect(scoreCollegeStats({ rush_yd: 40, rec: 5, rec_yd: 60, rec_td: 1, conversion: 1 })).toBe(20.5);
    expect(scoreCollegeStats(null)).toBeNull();
    expect(scoreCollegeStats({})).toBeNull();
    expect(scoreCollegeStats({ rush_yd: 0 })).toBe(0);
    expect(scoreCollegeStats({ offensive_td: 3, field_goal: 2, win: 1, turnover: 2 }, COLLEGE_TEAM_POINTS)).toBe(22);
  });
  it("locks Friday players without locking Saturday players", () => {
    const now = Date.parse("2026-10-10T01:00:00Z");
    expect(collegeKickoffLocked("2026-10-09T23:00:00Z", "pre", now)).toBe(true);
    expect(collegeKickoffLocked("2026-10-10T18:00:00Z", "pre", now)).toBe(false);
    expect(collegeKickoffLocked(null, "pre", now)).toBe(false);
    expect(collegeKickoffLocked("2026-10-09T23:00:00Z", "postponed", now)).toBe(false);
  });
  it("runs college on the shared lineup engine without kicker/defense eligibility", () => {
    expect(isDailySport("ncaaf")).toBe(true);
    expect(canFill("ncaaf", "TEAM_OFFENSE", ["TEAM_OFFENSE"])).toBe(true);
    expect(canFill("ncaaf", "FLEX", ["TEAM_OFFENSE"])).toBe(false);
    expect(canFill("ncaaf", "FLEX", ["QB"])).toBe(false);
    expect(canFill("ncaaf", "SUPERFLEX", ["QB"])).toBe(true);
    expect(positionFilters("ncaaf")).not.toContain("DEF");
    expect(positionFilters("ncaaf")).not.toContain("K");
  });
});