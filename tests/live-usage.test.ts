import { describe, expect, it } from "vitest";
import { mergeLiveUsage, playedLine } from "../src/lib/live-usage";
import { DEFAULT_LAB_SCORING, SCORING_PRESETS } from "../src/lib/lab";
import type { UsageWeek } from "../src/lib/lab-boards";

const ppr = { ...DEFAULT_LAB_SCORING, ...SCORING_PRESETS.find((p) => p.key === "ppr")!.scoring };
const pos = new Map([["a", "WR"], ["b", "RB"], ["c", "WR"]]);

describe("Live box-score usage merge", () => {
  it("adds the in-progress week scored with the requested scoring rules", () => {
    const usage: Record<string, UsageWeek[]> = { a: [{ w: 7, tgt: 8, tgtShare: null, air: null, car: 0, carShare: null, ppr: 12 }] };
    const merged = mergeLiveUsage(usage, [
      { player_id: "a", week: 8, pts_std: 14, stats_json: { rec_tgt: 12, rec: 10, rec_yd: 80, rec_td: 1 } },
    ], pos, ppr);
    expect(merged).toEqual([8]);
    const w8 = usage["a"]!.find((u) => u.w === 8)!;
    // PPR: 10 receptions + 80 yards + 1 touchdown = 24.
    expect(w8.ppr).toBe(24);
    expect(w8.tgt).toBe(12);
    expect(w8.rec).toBe(10);
    expect(usage["a"]!.map((u) => u.w)).toEqual([7, 8]);
  });

  it("ignores rows with no real usage so a bare active flag is not a game played", () => {
    const usage: Record<string, UsageWeek[]> = {};
    const merged = mergeLiveUsage(usage, [
      { player_id: "b", week: 8, pts_std: 0, stats_json: { gp: 1 } },
    ], pos, ppr);
    expect(merged).toEqual([]);
    expect(usage["b"]).toBeUndefined();
  });

  it("never overwrites a week the slow feed already published", () => {
    const usage: Record<string, UsageWeek[]> = { c: [{ w: 8, tgt: 5, tgtShare: 0.2, air: null, car: 0, carShare: null, ppr: 9.5 }] };
    const merged = mergeLiveUsage(usage, [
      { player_id: "c", week: 8, pts_std: 14, stats_json: { rec_tgt: 12, rec: 10, rec_yd: 80, rec_td: 1 } },
    ], pos, ppr);
    expect(merged).toEqual([]);
    expect(usage["c"]!.find((u) => u.w === 8)!.ppr).toBe(9.5);
  });

  it("treats kicking and defense lines as played", () => {
    expect(playedLine({ fgm_40_49: 2, xpm: 3 })).toBe(true);
    expect(playedLine({ pts_allow: 17, sack: 2 })).toBe(true);
    expect(playedLine({})).toBe(false);
  });
});
