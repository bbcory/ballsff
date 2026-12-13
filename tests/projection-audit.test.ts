import { describe, expect, it } from "vitest";
import { notPlaying } from "@/lib/injury-status";
import { availabilityMultiplier, projectPlayerWeek } from "@/lib/projection-model";
import { selectWeeklyProjection } from "@/lib/projection-selection";
import { liveInjuryFactor, LIVE_INJURY, situationalLiveProjection } from "@/lib/live-projection";
import { DEFAULT_SCORING } from "@/lib/league-settings";

// Dec 12, 2026 projection audit.
describe("one rule for who is not playing", () => {
  const out = ["Out", "O", "Inactive", "Doubtful", "D", "IR", "Injured Reserve", "PUP", "NFI", "Sus", "Susp", "Suspended", "DNR", "NA", "COV", " out "];
  const plays = ["", "Questionable", "Q", "Probable", "Active", "Healthy", null, undefined];
  it("every tag that means he sits is caught, in any spelling", () => {
    for (const s of out) expect(notPlaying(s), s).toBe(true);
    for (const s of plays) expect(notPlaying(s as string), String(s)).toBe(false);
  });
  it("the model and every screen agree with it", () => {
    for (const s of out) {
      expect(availabilityMultiplier(s), s).toBe(0);
      expect(selectWeeklyProjection({ position: "RB", injury: s, appPoints: 12, appKnown: true, scoring: DEFAULT_SCORING, team: "MIA" }), s).toBe(0);
    }
    expect(availabilityMultiplier("Questionable")).toBe(0.85);
    expect(availabilityMultiplier("Q")).toBe(0.85);
    expect(selectWeeklyProjection({ position: "RB", injury: "Questionable", appPoints: 12, appKnown: true, scoring: DEFAULT_SCORING, team: "MIA" })).toBe(12);
  });
});

describe("a backup stepping into a starter's job", () => {
  const wk = (week: number, c: number, y: number) => ({ week, stats: { rush_att: c, rush_yd: y, rec_tgt: 1, rec: 1, rec_yd: 4, off_snp: 10 } });
  const observed = [wk(8, 2, 6), wk(9, 3, 10), wk(10, 2, 9), wk(11, 3, 8), wk(12, 2, 7), wk(13, 4, 1)];
  const context = { matchupRatio: 1, impliedTotal: 22.5, spread: 0, windMph: 0, precipPct: 0, dome: true, bye: false, injuryStatus: "", playProbability: 1 };
  it("follows the outside number all the way up, not three times his old line", () => {
    // His own season says about 2 points. Priced as a backup (season prior) while the weekly number says 15.
    const r = projectPlayerWeek({ position: "RB", priorPoints: 1.5, observed, throughWeek: 13, context, anchorPoints: 15 });
    expect(r.points).toBeGreaterThan(11);
    expect(r.contributions.notes).toContain("Bigger role this week than he has had");
  });
  it("still projects him small when nothing says his job changed", () => {
    const r = projectPlayerWeek({ position: "RB", priorPoints: 1.5, observed, throughWeek: 13, context, anchorPoints: 2 });
    expect(r.points).toBeLessThan(3);
  });
});

describe("in-game doubtful to return", () => {
  const game = { status: "in" as const, period: 2, secondsRemaining: 2000, clock: "3:20", teamScore: 7, oppScore: 7, hasPossession: true, isRedZone: false };
  it("counts as out for the rest of the game", () => {
    expect(liveInjuryFactor(LIVE_INJURY.doubtful)).toBe(0);
    expect(situationalLiveProjection({ points: 6.2, projected: 15, position: "WR", game, liveInjury: LIVE_INJURY.doubtful }).liveProjected).toBe(6.2);
    expect(situationalLiveProjection({ points: 6.2, projected: 15, position: "WR", game, liveInjury: LIVE_INJURY.questionable }).liveProjected).toBeGreaterThan(6.2);
  });
});

import { savedProjectionPoints } from "@/lib/projection-selection";
import { DEFAULT_SCORING as RULES } from "@/lib/league-settings";
describe("a saved model row in a league's scoring (trade reviews use it)", () => {
  const row = { points_ppr: 14.2, stats_json: { rush_att: 13, rush_yd: 55, rush_td: 0.4, rec: 3, rec_yd: 22, rec_tgt: 4 } };
  it("converts PPR to the league's preset by receptions when only a column is known", () => {
    expect(savedProjectionPoints(row, "RB", "proj_ppr")).toBe(14.2);
    expect(savedProjectionPoints(row, "RB", "proj_half_ppr")).toBe(12.7);
    expect(savedProjectionPoints(row, "RB", "proj_std")).toBe(11.2);
  });
  it("scores the stat line with the league's own rules when it has them", () => {
    const te = savedProjectionPoints({ points_ppr: 9, stats_json: { rec: 5, rec_yd: 40 } }, "TE", "proj_ppr", { ...RULES, rec: 1, rec_te_bonus: 0.5 });
    expect(te).toBeCloseTo(4 + 5 + 2.5, 1);
  });
  it("a row we had at zero stays zero", () => {
    expect(savedProjectionPoints({ points_ppr: 0, stats_json: {} }, "RB", "proj_std", RULES)).toBe(0);
  });
});
