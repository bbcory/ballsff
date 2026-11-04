import { describe, expect, it } from "vitest";

import { DEFAULT_SCORING } from "@/lib/league-settings";
import { scoreBreakdown, scoreStatLine } from "@/lib/scoring";

const rb = { rush_yd: 112, rush_td: 1, rush_fd: 6, rec: 3, rec_yd: 20, rec_fd: 1, fum: 1, fum_lost: 0, kr_yd: 40, st_td: 1 };

describe("optional scoring categories", () => {
  it("leave existing leagues unchanged when not set", () => {
    // 11.2 rush yds + 6 TD + 3 rec + 2 rec yds = 22.2 in PPR; extras are all 0 by default.
    expect(scoreStatLine(rb, "RB", DEFAULT_SCORING)).toBe(22.2);
  });

  it("pay first downs, yardage bonuses, returns and fumbles when set", () => {
    const s = { ...DEFAULT_SCORING, rush_fd: 0.5, rec_fd: 0.5, bonus_rush_100: 3, bonus_rush_200: 5, ret_yd: 0.04, st_td: 6, fum: -1 };
    // 22.2 + 3.5 first downs + 3 (100+ rush) + 1.6 return yds + 6 return TD - 1 fumble
    expect(scoreStatLine(rb, "RB", s)).toBe(35.3);
  });

  it("charges missed extra points", () => {
    const s = { ...DEFAULT_SCORING, xp_miss: -1 };
    expect(scoreStatLine({ xpm: 3, xpmiss: 1 }, "K", s)).toBe(scoreStatLine({ xpm: 3 }, "K", DEFAULT_SCORING) - 1);
  });

  it("never pays team defenses again for player return rules", () => {
    const s = { ...DEFAULT_SCORING, ret_yd: 0.1, st_td: 6 };
    expect(scoreStatLine({ kr_yd: 100, st_td: 1 }, "DEF", s)).toBe(scoreStatLine({ kr_yd: 100, st_td: 1 }, "DEF", DEFAULT_SCORING));
  });

  it("itemises the same points in the breakdown", () => {
    const s = { ...DEFAULT_SCORING, bonus_rush_100: 3, rush_fd: 0.5 };
    const parts = scoreBreakdown(rb, "RB", s);
    expect(parts.find((p) => p.label === "100+ rushing yards")?.points).toBe(3);
    expect(parts.find((p) => p.label === "Rushing first downs")?.points).toBe(3);
    expect(parts.reduce((sum, p) => sum + p.points, 0)).toBeCloseTo(scoreStatLine(rb, "RB", s), 5);
  });
});
