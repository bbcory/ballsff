import { describe, expect, it } from "vitest";
import { DEFAULT_SCORING } from "./league-settings";
import { scoringFromEspn } from "./espn-scoring";
import { scoreStatLine } from "./scoring";

describe("scoringFromEspn", () => {
  const items = [
    { statId: 53, points: 1, pointsOverrides: { "6": 1.5 } }, { statId: 42, points: 0.1 }, { statId: 43, points: 6 },
    { statId: 3, points: 0.04 }, { statId: 4, points: 4 }, { statId: 20, points: -2 },
    { statId: 56, points: 1 }, { statId: 57, points: 3 },
    { statId: 99, points: 1 }, { statId: 96, points: 2 }, { statId: 130, points: 2 }, { statId: 121, points: 0 }, { statId: 122, points: -1 },
    { statId: 45, points: 2 }, { statId: 46, points: 1 }, { statId: 114, points: 0.04 },
  ];
  const { rules, changes, unsupported } = scoringFromEspn(items, DEFAULT_SCORING);

  it("maps ESPN items, the TE premium and exclusive yardage bonuses", () => {
    expect(rules.rec).toBe(1);
    expect(rules.rec_te_bonus).toBe(0.5);
    expect(rules.bonus_rec_100).toBe(1);
    expect(rules.bonus_rec_200).toBe(2);
    expect(rules.def_ya_200_299).toBe(2);
    expect(rules.def_pa_22_27).toBe(-1);
    expect(rules.rush_yd).toBe(0); // ESPN lists no rushing yards here, so it scores nothing
    expect(changes.length).toBeGreaterThan(0);
  });

  it("names ESPN rules BB can't score", () => {
    expect(unsupported).toEqual(["kickoff return yards (0.04)"]);
  });

  it("maps the 40+ and 50+ yard TD bonuses, which stack", () => {
    expect(rules.rec_td_40).toBe(2);
    expect(rules.rec_td_50).toBe(1);
    // A 55-yard TD catch: 6 for the TD + 2 (40+) + 1 (50+) + 5.5 yards + 1 catch.
    expect(scoreStatLine({ rec: 1, rec_yd: 55, rec_td: 1, rec_td_40p: 1, rec_td_50p: 1 }, "WR", rules)).toBeCloseTo(15.5);
    // A 45-yarder only gets the 40+ bonus.
    expect(scoreStatLine({ rec: 1, rec_yd: 45, rec_td: 1, rec_td_40p: 1 }, "WR", rules)).toBeCloseTo(13.5);
  });

  it("scores 18-21 and 22-27 points allowed apart once split", () => {
    expect(scoreStatLine({ pts_allow: 19 }, "DEF", rules)).toBe(0);
    expect(scoreStatLine({ pts_allow: 24 }, "DEF", rules)).toBe(-1);
    expect(scoreStatLine({ pts_allow: 24 }, "DEF", DEFAULT_SCORING)).toBe(0);
  });
});
