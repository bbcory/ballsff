import { describe, expect, it } from "vitest";

import { buildStatLineIndex, playStatLine, type StatTable } from "@/lib/live-stat-lines";

const batting: StatTable = {
  team: "CHW",
  title: "batting",
  columns: ["H-AB", "AB", "R", "H", "RBI", "HR", "SB", "K", "AVG"],
  rows: [
    { name: "S. Antonacci", values: ["1-3", "3", "1", "1", "2", "0", "0", "1", ".333"] },
    { name: "K. Teel", values: ["133-480", "480", "77", "133", "48", "8", "0", "82", ".277"] },
  ],
};

const pitching: StatTable = {
  team: "HOU",
  title: "pitching",
  columns: ["IP", "H", "R", "ER", "BB", "K", "HR", "PC-ST", "ERA", "PC"],
  rows: [{ name: "F. Valdez", values: ["5.0", "3", "1", "1", "1", "6", "0", "77-48", "1.80", "77"] }],
};

const passing: StatTable = {
  team: "PHI",
  title: "passing",
  columns: ["C/ATT", "YDS", "AVG", "TD", "INT", "SACK", "QBR", "RTG"],
  rows: [{ name: "J. Hurts", values: ["24/35", "268", "7.7", "3", "1", "2/18", "65.4", "102.1"] }],
};

describe("buildStatLineIndex", () => {
  it("formats a baseball batting line", () => {
    const index = buildStatLineIndex("mlb", [batting], "post");
    expect(index.get("CHW|antonacci")?.line).toBe("1-3 · 2 RBI · 1 R");
  });

  it("formats a pitching line from IP, K and ER", () => {
    const index = buildStatLineIndex("mlb", [pitching], "post");
    expect(index.get("HOU|valdez|pitch")?.line).toBe("5.0 IP · 6 K · 1 ER");
  });

  it("drops season-total rows while the game is live", () => {
    const index = buildStatLineIndex("mlb", [batting], "in");
    expect(index.get("CHW|teel")).toBeUndefined();
    const final = buildStatLineIndex("mlb", [batting], "post");
    expect(final.get("CHW|teel")).toBeDefined();
  });

  it("formats a passing line", () => {
    const index = buildStatLineIndex("nfl", [passing], "in");
    expect(index.get("PHI|hurts")?.line).toBe("24/35 · 268 YDS · 3 TD · 1 INT");
  });
});

describe("playStatLine", () => {
  const index = buildStatLineIndex("mlb", [batting, pitching], "post");

  it("matches a play's full name to the box score's abbreviated one", () => {
    expect(playStatLine(index, { team: "CHW", athleteName: "Sam Antonacci", athleteRole: "batter" })).toBe(
      "1-3 · 2 RBI · 1 R",
    );
  });

  it("uses the pitching table when the play belongs to a pitcher", () => {
    expect(playStatLine(index, { team: "HOU", athleteName: "Framber Valdez", athleteRole: "pitcher" })).toBe(
      "5.0 IP · 6 K · 1 ER",
    );
  });

  it("returns nothing for non-player plays", () => {
    expect(playStatLine(index, { team: "CHW" })).toBe("");
  });
});

describe("basketball play stats", () => {
  const box: StatTable = {
    team: "PHI", title: "players",
    columns: ["MIN", "PTS", "FG", "3PT", "FT", "REB", "AST", "TO", "STL", "BLK", "PF"],
    rows: [{ name: "T. Maxey", values: ["30", "23", "8-15", "3-7", "4-5", "4", "6", "2", "1", "0", "2"] }],
  };
  const index = buildStatLineIndex("nba", [box], "in");
  const at = (text: string, playType = "") => playStatLine(index, { team: "PHI", athleteName: "Tyrese Maxey", text, playType });
  it("missed jumper shows shooting, not rebounds", () => expect(at("Tyrese Maxey misses 18-foot jumper")).toBe("23 PTS · 8/15 FG"));
  it("three shows 3PT split", () => expect(at("Tyrese Maxey makes 26-foot three point jumper")).toBe("23 PTS · 3/7 3PT"));
  it("free throw shows FT split", () => expect(at("Tyrese Maxey makes free throw 1 of 2")).toBe("23 PTS · 4/5 FT"));
  it("turnover shows turnovers", () => expect(at("Tyrese Maxey bad pass (Brunson steals)")).toBe("2 TO"));
  it("rebound shows rebounds", () => expect(at("Tyrese Maxey defensive rebound")).toBe("4 REB"));
  it("assist shows assists", () => expect(at("Tyrese Maxey assists", "Assist")).toBe("6 AST"));
});

describe("receiving line shows targets", () => {
  it("adds targets beside catches", async () => {
    const { realLine } = await import("@/lib/live-stat-lines");
    const cols = ["REC", "YDS", "AVG", "TD", "LONG", "TGT"];
    expect(realLine("nfl", "Receiving", cols, ["5", "61", "12.2", "1", "24", "7"])).toBe("61 yd, 5 rec, 7 tgt, 1 td");
    expect(realLine("nfl", "Receiving", cols, ["0", "0", "0", "0", "0", "1"])).toBe("0 yd, 1 tgt");
    expect(realLine("nfl", "Receiving", ["REC", "YDS", "AVG", "TD", "LONG"], ["3", "28", "9.3", "0", "14"])).toBe("28 yd, 3 rec");
  });
});
