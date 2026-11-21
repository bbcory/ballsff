import { describe, expect, it } from "vitest";
import { labProjectionRules, selectWeeklyProjection } from "../src/lib/projection-selection";
import { scoreStatLine } from "../src/lib/scoring";

describe("same league, same weekly projection", () => {
  const scoring = labProjectionRules({ rec: 1, tePrem: 0.25, passTd: 4 });
  it("keeps Ja'Marr on the current BB projection, not the old 19.6 feed board", () => {
    const stats = { rec: 6.77, rec_yd: 81.28, rec_td: 1.05, rush_yd: 0.69 };
    const points = scoreStatLine(stats, "WR", scoring);
    expect(points).toBe(21.27);
    expect(selectWeeklyProjection({ position: "WR", scoring, appPoints: points, feedStats: { rec: 5, rec_yd: 86, rec_td: 1 } })).toBe(21.27);
  });
  it("preserves Big Balls' 0.25 TE premium without adding it to WR or RB", () => {
    const stats = { rec: 4, rec_yd: 50 };
    expect(scoreStatLine(stats, "TE", scoring)).toBe(10);
    expect(scoreStatLine(stats, "WR", scoring)).toBe(9);
    expect(scoreStatLine(stats, "RB", scoring)).toBe(9);
  });
  it("preserves full custom scoring, not just PPR and TE premium", () => {
    const custom = labProjectionRules({ rec: 1, tePrem: 0, passTd: 4 }, { rec_yd: 0.2, rush_td: 8, rec_te_bonus: 0.25 });
    expect(scoreStatLine({ rec: 4, rec_yd: 50 }, "WR", custom)).toBe(14);
    expect(scoreStatLine({ rush_td: 1 }, "RB", custom)).toBe(8);
  });
  it("feed-selected leagues score the raw feed with their own rules", () => {
    expect(selectWeeklyProjection({ position: "TE", scoring, feedStats: { rec: 4, rec_yd: 50 } })).toBe(10);
  });
  it("honors out and bye status on both screens", () => {
    expect(selectWeeklyProjection({ position: "WR", scoring, injury: "OUT", appPoints: 21.27 })).toBe(0);
    expect(selectWeeklyProjection({ position: "WR", scoring, onBye: true, appPoints: 21.27 })).toBe(0);
  });
  it("keeps a near-zero model number (a backup QB) instead of swapping in recent form", () => {
    const scoring = labProjectionRules({ rec: 1, tePrem: 0, passTd: 4 });
    expect(selectWeeklyProjection({ position: "QB", scoring, appPoints: 0, appKnown: true, prior: [22] })).toBe(0);
    expect(selectWeeklyProjection({ position: "QB", scoring, appPoints: 0, prior: [22] })).toBeGreaterThan(10);
  });
});
