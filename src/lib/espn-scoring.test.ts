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
    // ESPN sent no rushing items at all here: rushing is left as it was, never zeroed.
    expect(rules.rush_yd).toBe(DEFAULT_SCORING.rush_yd);
    expect(rules.rush_td).toBe(DEFAULT_SCORING.rush_td);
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

  it("reads per-position values when ESPN sends no main value", () => {
    const r = scoringFromEspn(
      [
        { statId: 53, points: 0, pointsOverrides: { "2": 1, "4": 1, "6": 1.5 } },
        { statId: 42, points: 0, pointsOverrides: { "4": 0.1, "6": 0.1 } },
        { statId: 43, points: 0, pointsOverrides: { "4": 6 } },
        { statId: 24, points: 0.1 }, { statId: 25, points: 6 }, { statId: 3, points: 0.04 }, { statId: 4, points: 4 },
      ],
      DEFAULT_SCORING,
    ).rules;
    expect(r.rec).toBe(1);
    expect(r.rec_te_bonus).toBe(0.5);
    expect(r.rec_yd).toBe(0.1);
    expect(r.rec_td).toBe(6);
    // A 9-catch, 150-yard, 1-TD game is 30 points, not 0.
    expect(scoreStatLine({ rec: 9, rec_yd: 150, rec_td: 1 }, "WR", r)).toBeCloseTo(30);
  });

  it("never wipes receiving when ESPN sends none of it, and repairs a wiped league", () => {
    const passRush = [{ statId: 3, points: 0.04 }, { statId: 4, points: 4 }, { statId: 24, points: 0.1 }, { statId: 25, points: 6 }];
    const kept = scoringFromEspn(passRush, { ...DEFAULT_SCORING, rec: 0.5 });
    expect(kept.rules.rec).toBe(0.5);
    expect(kept.rules.rec_yd).toBe(0.1);
    expect(kept.kept.some((k) => k.includes("receiving"))).toBe(true);

    const wiped = { ...DEFAULT_SCORING, rec: 0, rec_yd: 0, rec_td: 0 };
    const fixed = scoringFromEspn(passRush, wiped).rules;
    expect(scoreStatLine({ rec: 9, rec_yd: 150, rec_td: 1 }, "WR", fixed)).toBeCloseTo(30);
  });

  it("keeps a standard (0 per catch) league at 0 per catch", () => {
    const r = scoringFromEspn([{ statId: 42, points: 0.1 }, { statId: 43, points: 6 }, { statId: 24, points: 0.1 }, { statId: 25, points: 6 }, { statId: 3, points: 0.04 }, { statId: 4, points: 4 }], DEFAULT_SCORING).rules;
    expect(r.rec).toBe(0);
    expect(r.rec_yd).toBe(0.1);
  });
});

describe("ESPN position scoring for receptions (PPR + 1.25 TE)", () => {
  const base = [{ statId: 42, points: 0.1 }, { statId: 43, points: 6 }, { statId: 24, points: 0.1 }, { statId: 25, points: 6 }, { statId: 3, points: 0.04 }, { statId: 4, points: 4 }];
  it("main value is the TE value, other positions overridden to 1", () => {
    const { rules } = scoringFromEspn([...base, { statId: 53, points: 1.25, pointsOverrides: { "0": 1, "2": 1, "4": 1, "23": 1 } }], DEFAULT_SCORING);
    expect(rules.rec).toBe(1);
    expect(rules.rec_te_bonus).toBe(0.25);
  });
  it("the stat listed twice, the per-position entry last", () => {
    const { rules } = scoringFromEspn([...base, { statId: 53, points: 1 }, { statId: 53, points: 0, pointsOverrides: { "6": 1.25 } }], DEFAULT_SCORING);
    expect(rules.rec).toBe(1);
    expect(rules.rec_te_bonus).toBe(0.25);
  });
  it("main 1 with a TE override", () => {
    const { rules } = scoringFromEspn([...base, { statId: 53, points: 1, pointsOverrides: { "6": 1.25 } }], DEFAULT_SCORING);
    expect(rules.rec).toBe(1);
    expect(rules.rec_te_bonus).toBe(0.25);
  });
});

describe("ESPN's own position ids (the real linked league, Dec 29, 2026)", () => {
  // Keys are positions: 1 QB, 2 RB, 3 WR, 4 TE, 15 P. Read as lineup slots, 4 looked like a receiver and every catch paid 1.25.
  const all = (v: number) => ({ "1": v, "2": v, "3": v, "4": v, "15": v });
  const { rules, unsupported } = scoringFromEspn([
    { statId: 53, points: 0, pointsOverrides: { ...all(1), "4": 1.25 } },
    { statId: 42, points: 0, pointsOverrides: all(0.1) }, { statId: 43, points: 0, pointsOverrides: all(6) }, { statId: 44, points: 0, pointsOverrides: all(2) },
    { statId: 45, points: 0, pointsOverrides: all(1) }, { statId: 46, points: 0, pointsOverrides: all(2) },
    { statId: 24, points: 0.1, pointsOverrides: {} }, { statId: 25, points: 6, pointsOverrides: {} }, { statId: 3, points: 0.04 }, { statId: 4, points: 4 },
    { statId: 99, points: 0, pointsOverrides: { "16": 1 } }, { statId: 101, points: 6, pointsOverrides: { "16": 6 } },
    { statId: 80, points: 3 }, { statId: 77, points: 4 }, { statId: 198, points: 5 }, { statId: 201, points: 6 },
  ], { ...DEFAULT_SCORING, rec: 1.25, rec_te_bonus: 0 });
  it("1 a catch, 1.25 for a tight end", () => {
    expect([rules.rec, rules.rec_te_bonus, rules.rec_yd, rules.rec_td, rules.def_sack, rules.def_td]).toEqual([1, 0.25, 0.1, 6, 1, 6]);
    expect(unsupported).toEqual([]);
    expect(scoreStatLine({ rec: 9, rec_yd: 121, rec_td: 1 }, "WR", rules)).toBeCloseTo(27.1);
    expect(scoreStatLine({ rec: 7, rec_yd: 96 }, "TE", rules)).toBeCloseTo(18.35);
  });
  it("a 60-yard field goal pays its own value; where ESPN has none it pays the 50+ value", () => {
    expect(scoreStatLine({ fgm_50_59: 1, fgm_60p: 1 }, "K", rules)).toBe(11);
    expect(scoreStatLine({ fgm_60p: 1 }, "K", DEFAULT_SCORING)).toBe(5);
  });
});
