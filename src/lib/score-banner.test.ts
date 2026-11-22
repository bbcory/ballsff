import { describe, expect, it } from "vitest";

import { scoreBanner, touchdownHeadline, touchdownYards, turnoverBanner } from "./score-banner";

const p = (text: string, playType = "", isScoring = true, scoreValue: number | null = null) => ({ text, playType, isScoring, scoreValue });

describe("scoreBanner", () => {
  it("calls football scores by name with points", () => {
    expect(scoreBanner("nfl", p("J.Cook up the middle for 11 yards, TOUCHDOWN.", "Rushing Touchdown", true, 6))).toMatchObject({ label: "Touchdown", points: 6 });
    expect(scoreBanner("nfl", p("James Cook 11 Yd Run (Tyler Bass Kick)", "Rushing Touchdown"))).toMatchObject({ label: "Touchdown", points: 6 });
    expect(scoreBanner("nfl", p("T.Bass 45 yard field goal is GOOD", "Field Goal Good", true, 3))).toMatchObject({ label: "Field goal", points: 3 });
    expect(scoreBanner("ncaaf", p("Tackled in the end zone for a SAFETY", "Safety", true, 2))).toMatchObject({ label: "Safety", points: 2 });
    expect(scoreBanner("nfl", p("TWO-POINT CONVERSION ATTEMPT. J.Allen pass to K.Shakir is complete. ATTEMPT SUCCEEDS.", "Two-point Conversion"))).toMatchObject({ label: "2-pt conversion", points: 2 });
  });

  it("leaves extra points, non-scoring plays and basketball plain", () => {
    expect(scoreBanner("nfl", p("T.Bass extra point is GOOD", "Extra Point Good", true, 1))).toBeNull();
    expect(scoreBanner("nfl", p("J.Cook for 11 yards", "Rush", false))).toBeNull();
    expect(scoreBanner("nba", p("Jayson Tatum makes 25-foot three point jumper", "Jump Shot", true, 3))).toBeNull();
  });

  it("names hockey goals by strength and skips shootout goals", () => {
    expect(scoreBanner("nhl", p("Auston Matthews Goal (12) Wrist Shot, 17 ft, power play", "Power Play Goal"))?.label).toBe("Power-play goal");
    expect(scoreBanner("nhl", p("Goal, short handed", "Goal"))?.label).toBe("Shorthanded goal");
    expect(scoreBanner("nhl", p("Goal, empty net", "Goal"))?.label).toBe("Empty-net goal");
    expect(scoreBanner("nhl", p("Matthews Goal (3) Snap Shot", "Goal"))).toMatchObject({ label: "Goal", points: null });
  });

  it("names soccer and baseball scores", () => {
    expect(scoreBanner("soccer", p("Own Goal by X", "Own Goal"))?.label).toBe("Own goal");
    expect(scoreBanner("soccer", p("Goal! Penalty converted", "Penalty - Scored"))?.label).toBe("Penalty goal");
    expect(scoreBanner("mlb", p("Aaron Judge homers (40) on a fly ball to left field. Juan Soto scores.", "Home Run"))).toMatchObject({ label: "2-run homer", points: 2 });
    expect(scoreBanner("mlb", p("Aaron Judge homers (41) on a line drive to center field.", "Home Run"))).toMatchObject({ label: "Solo homer", points: 1 });
    expect(scoreBanner("mlb", p("Juan Soto singles. Judge scores. Stanton scores.", "Single"))).toMatchObject({ label: "2 runs score", points: 2 });
    expect(scoreBanner("mlb", p("Grand slam by X", "Home Run"))?.label).toBe("Grand slam");
  });
});

describe("football banner levels", () => {
  it("keeps field goals and two-point tries quieter than touchdowns", () => {
    expect(scoreBanner("nfl", p("T.Bass 45 yard field goal is GOOD", "Field Goal Good", true, 3))?.tone).toBe("minor");
    expect(scoreBanner("nfl", p("TWO-POINT CONVERSION ATTEMPT. ATTEMPT SUCCEEDS.", "Two-point Conversion"))?.tone).toBe("minor");
    expect(scoreBanner("nfl", p("J.Cook up the middle for 2 yards, TOUCHDOWN.", "Rushing Touchdown"))?.tone).toBe("major");
  });
  it("makes longer touchdowns louder", () => {
    expect(scoreBanner("nfl", p("N.Chubb up the middle for 2 yards, TOUCHDOWN. extra point is GOOD.", "Rushing Touchdown"))).toMatchObject({ size: 1, yards: 2 });
    expect(scoreBanner("nfl", p("J.Goff pass short left to A.St. Brown for 24 yards, TOUCHDOWN.", "Passing Touchdown"))).toMatchObject({ size: 2, yards: 24 });
    expect(scoreBanner("nfl", p("N.Chubb right end for 61 yards, TOUCHDOWN.", "Rushing Touchdown"))).toMatchObject({ size: 3, yards: 61 });
    expect(scoreBanner("nfl", p("Taron Johnson 12 Yd Interception Return (Tyler Bass Kick)", "Interception Return Touchdown"))).toMatchObject({ size: 2, yards: 12 });
  });
  it("reads the scoring play's yards, not numbers after it", () => {
    expect(touchdownYards("J.Goff pass deep right to J.Williams for 43 yards, TOUCHDOWN. PENALTY on TB, Roughing the Passer, enforced for 15 yards.")).toBe(43);
    expect(touchdownYards("James Cook 11 Yd Run (Tyler Bass Kick)")).toBe(11);
    expect(touchdownYards("TOUCHDOWN")).toBeNull();
  });
});

describe("turnoverBanner", () => {
  const t = (text: string, playType = "", isTurnover = true) => ({ text, playType, isScoring: false, isTurnover });
  it("flags an interception and names who made it", () => {
    expect(turnoverBanner("nfl", t("B.Mayfield pass short middle intended for M.Evans INTERCEPTED by B.Branch at DET 31.", "Pass Interception Return"))).toEqual({ label: "Interception", by: "B.Branch" });
    expect(turnoverBanner("ncaaf", t("Quinn Ewers pass intercepted by Caleb Downs at the 20", "Interception Return"))).toEqual({ label: "Interception", by: "Caleb Downs" });
  });
  it("skips picks that did not stand, and return touchdowns", () => {
    expect(turnoverBanner("nfl", t("pass INTERCEPTED by B.Branch. PENALTY on DET, Defensive Holding, No Play.", "Penalty", false))).toBeNull();
    expect(turnoverBanner("nfl", t("pass intended for M.Evans INTERCEPTED by B.Branch. The play was REVERSED. pass incomplete.", "Pass Incompletion", false))).toBeNull();
    expect(turnoverBanner("nfl", t("INTERCEPTED by B.Branch, returned for 40 yards, TOUCHDOWN.", "Interception Return Touchdown"))).toBeNull();
  });
  it("flags a lost fumble only when the feed counts the turnover", () => {
    expect(turnoverBanner("nfl", t("D.Montgomery up the middle for 3 yards. FUMBLES, RECOVERED by TB-L.David at TB 40.", "Fumble Recovery (Opponent)"))?.label).toBe("Fumble lost");
    expect(turnoverBanner("nfl", t("D.Montgomery FUMBLES, recovered by DET-J.Goff.", "Fumble Recovery (Own)", false))).toBeNull();
    expect(turnoverBanner("nba", t("bad pass turnover", "Turnover"))).toBeNull();
  });
});

describe("touchdownHeadline", () => {
  it("says what the touchdown play was", () => {
    expect(touchdownHeadline({ text: "Joe Burrow pass complete to Ja'Marr Chase for 12 yards, TOUCHDOWN", playType: "Passing Touchdown" })).toBe("12-yd TD pass");
    expect(touchdownHeadline({ text: "James Cook 11 Yd Run (Tyler Bass Kick)", playType: "Rushing Touchdown" })).toBe("11-yd TD run");
    expect(touchdownHeadline({ text: "Taron Johnson 42 Yd Interception Return (Tyler Bass Kick)", playType: "Interception Return Touchdown" })).toBe("42-yd interception return TD");
    expect(touchdownHeadline({ text: "TOUCHDOWN", playType: "" })).toBe("Touchdown");
    const ret = { text: "R.Fitzgerald kicks 51 yards from CAR 35 to BLT 14. D.Walker for 86 yards, TOUCHDOWN. R.Patterson extra point is GOOD.", playType: "Kickoff Return Touchdown" };
    expect(touchdownHeadline(ret)).toBe("86-yd kickoff return TD");
    expect(scoreBanner("nfl", { ...ret, isScoring: true })).toMatchObject({ label: "Touchdown", size: 3, yards: 86 });
  });
});
