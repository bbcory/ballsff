import { describe, expect, it } from "vitest";
import { buildStatLineIndex, playStatLine, realify, realLine } from "../src/lib/live-stat-lines";

describe("fan-style stat lines on play cards", () => {
  it("football by table", () => {
    expect(realLine("nfl", "Dallas Passing", ["C/ATT", "YDS", "AVG", "TD", "INT"], ["16/30", "209", "7.0", "0", "0"])).toBe("209 yd, 16/30");
    expect(realLine("nfl", "Dallas Passing", ["C/ATT", "YDS", "AVG", "TD", "INT"], ["24/35", "268", "7.7", "3", "1"])).toBe("268 yd, 24/35, 3 td, 1 int");
    expect(realLine("nfl", "Dallas Receiving", ["REC", "YDS", "AVG", "TD", "LONG", "TGTS"], ["5", "61", "12.2", "0", "26", "7"])).toBe("61 yd, 5 rec, 7 tgt");
    expect(realLine("nfl", "Dallas Rushing", ["CAR", "YDS", "AVG", "TD", "LONG"], ["15", "60", "4.0", "1", "12"])).toBe("60 yd, 15 car, 1 td");
    expect(realLine("nfl", "San Francisco Defensive", ["TOT", "SOLO", "SACKS", "TFL", "PD", "QB HTS", "TD"], ["2", "1", "0", "0", "0", "0", "0"])).toBe("2 tkl");
    expect(realLine("nfl", "San Francisco Defensive", ["TOT", "SOLO", "SACKS", "TFL", "PD", "QB HTS", "TD"], ["6", "4", "1.5", "2", "1", "2", "0"])).toBe("6 tkl, 1.5 sacks, 1 pd");
    expect(realLine("nfl", "San Francisco Kicking", ["FG", "PCT", "LONG", "XP", "PTS"], ["2/3", "66.7", "48", "4/4", "10"])).toBe("2/3 fg, 4/4 xp, 10 pts");
  });
  it("other sports", () => {
    expect(realLine("nba", "Starters", ["MIN", "FG", "3PT", "FT", "REB", "AST", "PTS"], ["34", "9-17", "3-7", "2-2", "8", "6", "23"])).toBe("23 pts, 8 reb, 6 ast");
    expect(realLine("mlb", "Batting", ["H-AB", "R", "H", "RBI", "HR", "BB"], ["2-4", "1", "2", "3", "1", "0"])).toBe("2-4, hr, 3 rbi, 1 r");
    expect(realLine("mlb", "Pitching", ["IP", "H", "R", "ER", "BB", "K"], ["6.0", "4", "1", "1", "2", "8"])).toBe("6.0 ip, 8 k, 1 er");
    expect(realLine("nhl", "Skaters", ["G", "A", "SOG", "HT"], ["1", "1", "4", "2"])).toBe("1 g, 1 a, 4 sog");
    expect(realLine("nhl", "Goalies", ["SA", "SV", "GA"], ["30", "28", "2"])).toBe("28 sv, 2 ga");
    expect(realify("23 PTS · 8/15 FG")).toBe("23 pts, 8/15 fg");
  });
  it("play cards get the fan style through the index", () => {
    const index = buildStatLineIndex("nfl", [{ team: "DAL", title: "Dallas Receiving", columns: ["REC", "YDS", "AVG", "TD"], rows: [{ athleteId: "lamb", name: "C. Lamb", values: ["5", "61", "12.2", "0"] }] }], "in");
    expect(playStatLine(index, { team: "DAL", athleteId: "lamb", athleteName: "CeeDee Lamb", athleteRole: "receiver" }, "real")).toBe("61 yd, 5 rec, 7 tgt");
    expect(playStatLine(index, { team: "DAL", athleteId: "lamb", athleteName: "CeeDee Lamb", athleteRole: "receiver" })).toBe("5 REC · 61 YDS");
  });
});
