import { describe, expect, it } from "vitest";
import { basePoints, boxToFantasyStats } from "../src/lib/fantasy-live.server";
import { statFingerprint } from "../src/lib/sleeper.server";

const cat = (name: string, keys: string[], id: string, stats: string[]) => ({ name, keys, athletes: [{ athlete: { id }, stats }] });
const game = {
  boxscore: {
    players: [
      { team: { abbreviation: "PIT" }, statistics: [cat("fumbles", ["fumblesLost", "fumblesRecovered"], "p1", ["0", "2"]), cat("defensive", ["sacks", "defensiveTouchdowns"], "p2", ["3", "1"])] },
      { team: { abbreviation: "CIN" }, statistics: [cat("fumbles", ["fumblesLost", "fumblesRecovered"], "c1", ["1", "0"])] },
    ],
  },
  header: { competitions: [{ status: { type: { state: "in" } }, competitors: [
    { homeAway: "home", score: "27", team: { abbreviation: "PIT" } },
    { homeAway: "away", score: "20", team: { abbreviation: "CIN" } },
  ] }] },
  scoringPlays: [],
};

describe("live D/ST scoring", () => {
  it("credits only the opponent's lost fumbles, not own recoveries", () => {
    expect(boxToFantasyStats(game as never).teamDef.get("PIT")?.fum_rec).toBe(1);
  });
  it("removes the defense's own touchdown from the opponent's points allowed", () => {
    // CIN allowed 27, but 6 came from PIT's defensive TD.
    expect(boxToFantasyStats(game as never).teamDef.get("CIN")?.pts_allow).toBe(21);
  });
  it("gives D/ST a real baseline instead of zero", () => {
    // 3 sacks + 1 fum rec (2) + def TD (6) + 20 allowed (1) = 12
    expect(basePoints(boxToFantasyStats(game as never).teamDef.get("PIT") ?? {}).pts_std).toBe(12);
  });
});

const conversionGame = {
  boxscore: { players: [{ team: { abbreviation: "TEN", id: "10" }, statistics: [
    { name: "passing", athletes: [{ athlete: { id: "qb", displayName: "Cam Ward" }, stats: [] }] },
    { name: "rushing", athletes: [{ athlete: { id: "qb", displayName: "Cam Ward" }, stats: [] }] },
    { name: "receiving", athletes: [{ athlete: { id: "te", displayName: "Gunnar Helm" }, stats: [] }] },
  ] }] },
};

describe("live two-point conversions", () => {
  it("credits a successful pass to the QB and receiver for two points each", () => {
    const parsed = boxToFantasyStats({ ...conversionGame, scoringPlays: [{ id: "pass", team: { abbreviation: "TEN" }, text: "Touchdown (Cam Ward Pass to Gunnar Helm for Two-Point Conversion)" }] });
    expect(parsed.athletes.get("qb")?.pass_2pt).toBe(1);
    expect(parsed.athletes.get("te")?.rec_2pt).toBe(1);
    expect(basePoints(parsed.athletes.get("qb") ?? {}).pts_ppr).toBe(2);
    expect(basePoints(parsed.athletes.get("te") ?? {}).pts_ppr).toBe(2);
  });
  it("credits a successful rushing conversion separately from a touchdown", () => {
    const parsed = boxToFantasyStats({ ...conversionGame, scoringPlays: [{ id: "rush", team: { abbreviation: "TEN" }, text: "Touchdown (Cam Ward Run for Two-Point Conversion)" }] });
    expect(parsed.athletes.get("qb")?.rush_2pt).toBe(1);
    expect(basePoints(parsed.athletes.get("qb") ?? {}).pts_std).toBe(2);
    expect(parsed.athletes.get("qb")?.rush_td ?? 0).toBe(0);
  });
  it("does not credit failed attempts or nullified plays", () => {
    const parsed = boxToFantasyStats({ ...conversionGame, scoringPlays: [
      { id: "failed", team: { abbreviation: "TEN" }, text: "Touchdown (Two-Point Pass Conversion Failed)" },
      { id: "invalid", valid: false, team: { abbreviation: "TEN" }, text: "Touchdown (Cam Ward Run for Two-Point Conversion)" },
    ] });
    expect(basePoints(parsed.athletes.get("qb") ?? {}).pts_std).toBe(0);
  });
  it("counts a play appearing in both scoring and drive summaries only once", () => {
    const play = { id: "same", team: { abbreviation: "TEN" }, text: "Touchdown (Cam Ward Run for Two-Point Conversion)" };
    const parsed = boxToFantasyStats({ ...conversionGame, scoringPlays: [play], drives: { previous: [{ plays: [play] }] } });
    expect(parsed.athletes.get("qb")?.rush_2pt).toBe(1);
  });
  it("uses the final replay outcome and team-scoped abbreviated identities", () => {
    const parsed = boxToFantasyStats({ ...conversionGame, drives: { current: { plays: [{ id: "replay", start: { team: { id: "10" } }, text: "TWO-POINT CONVERSION ATTEMPT. C.Ward pass to G.Helm is complete. ATTEMPT FAILS. REVERSED. TWO-POINT CONVERSION ATTEMPT. C.Ward pass to G.Helm is complete. ATTEMPT SUCCEEDS." }] } } });
    expect(parsed.athletes.get("qb")?.pass_2pt).toBe(1);
    expect(parsed.athletes.get("te")?.rec_2pt).toBe(1);
  });
  it("never assigns a conversion to a matching name on the other team", () => {
    const parsed = boxToFantasyStats({ ...conversionGame, scoringPlays: [{ id: "other", team: { abbreviation: "CIN" }, text: "Touchdown (Cam Ward Run for Two-Point Conversion)" }] });
    expect(parsed.athletes.get("qb")?.rush_2pt ?? 0).toBe(0);
  });
});

describe("weekly stat correction detection", () => {
  it("detects a conversion correction even when the source's PPR total is unchanged", () => {
    expect(statFingerprint({ pts_ppr: 12, pass_2pt: 0 })).not.toBe(statFingerprint({ pts_ppr: 12, pass_2pt: 1 }));
  });
  it("ignores object key order, not stat changes", () => {
    expect(statFingerprint({ pass_2pt: 1, pts_ppr: 12 })).toBe(statFingerprint({ pts_ppr: 12, pass_2pt: 1 }));
  });
});

describe("live long touchdowns", () => {
  const longGame = {
    boxscore: { players: [{ team: { abbreviation: "CIN", id: "4" }, statistics: [
      { name: "passing", athletes: [{ athlete: { id: "qb", displayName: "Joe Burrow" }, stats: [] }] },
      { name: "rushing", athletes: [{ athlete: { id: "rb", displayName: "Chase Brown" }, stats: [] }] },
      { name: "receiving", athletes: [{ athlete: { id: "wr", displayName: "Ja'Marr Chase" }, stats: [] }] },
    ] }] },
  };
  it("credits 40+ and 50+ to the receiver and passer, stacking at 50+", () => {
    const parsed = boxToFantasyStats({ ...longGame, scoringPlays: [{ id: "a", team: { abbreviation: "CIN" }, text: "Ja'Marr Chase 52 Yd pass from Joe Burrow (Evan McPherson Kick)" }] } as never);
    expect(parsed.athletes.get("wr")?.rec_td_40p).toBe(1);
    expect(parsed.athletes.get("wr")?.rec_td_50p).toBe(1);
    expect(parsed.athletes.get("qb")?.pass_td_40p).toBe(1);
    expect(parsed.athletes.get("qb")?.pass_td_50p).toBe(1);
  });
  it("credits a 44-yard run with only the 40+ bonus and skips short TDs", () => {
    const parsed = boxToFantasyStats({ ...longGame, scoringPlays: [
      { id: "b", team: { abbreviation: "CIN" }, text: "Chase Brown 44 Yd Run (Evan McPherson Kick)" },
      { id: "c", team: { abbreviation: "CIN" }, text: "Ja'Marr Chase 12 Yd pass from Joe Burrow (Evan McPherson Kick)" },
    ] } as never);
    expect(parsed.athletes.get("rb")?.rush_td_40p).toBe(1);
    expect(parsed.athletes.get("rb")?.rush_td_50p ?? 0).toBe(0);
    expect(parsed.athletes.get("wr")?.rec_td_40p ?? 0).toBe(0);
  });
});
