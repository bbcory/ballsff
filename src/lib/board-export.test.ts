import { describe, expect, it } from "vitest";
import { boardToCsv, boardToText, defaultExportSize, exportFileName, positionRanks, type ExportBoardRow } from "./board-export";

const row = (over: Partial<ExportBoardRow>): ExportBoardRow => ({
  rank: 1, name: "Josh Allen", position: "QB", nflTeam: "BUF", age: 30, bye: 7,
  tierLabel: "Elite", dynastyValue: 9985.4, proj: 24.1, injury: "", draftedBy: null, ...over,
});

describe("board export", () => {
  it("covers every pick with room to spare", () => {
    expect(defaultExportSize(12, 17)).toBe(300); // 204 picks → 215 → 300
    expect(defaultExportSize(10, 9)).toBe(100);
    expect(defaultExportSize(14, 30)).toBe(400); // capped at the biggest size
    expect(defaultExportSize(12, 0)).toBe(100);
  });

  it("numbers players within their position in board order", () => {
    expect(positionRanks([{ position: "QB" }, { position: "WR" }, { position: "QB" }, { position: "" }])).toEqual(["QB1", "WR1", "QB2", "?1"]);
  });

  it("writes a header and escapes commas and quotes", () => {
    const csv = boardToCsv([
      row({}),
      row({ rank: 2, name: 'Ja\'Marr "J" Chase', position: "WR", nflTeam: "CIN", dynastyValue: null, injury: "Q", draftedBy: "Touchin, Jeantyals" }),
    ]);
    const lines = csv.trim().split("\n");
    expect(lines[0]).toBe("Rank,Player,Pos,Pos Rank,NFL Team,Age,Bye,Tier,Dynasty Value,Proj Pts/Game,Injury,Drafted By");
    expect(lines[1]).toBe("1,Josh Allen,QB,QB1,BUF,30,7,Elite,9985,24.1,,");
    expect(lines[2]).toBe('2,"Ja\'Marr ""J"" Chase",WR,WR1,CIN,30,7,Elite,,24.1,Q,"Touchin, Jeantyals"');
  });

  it("builds a readable pasteable list", () => {
    const text = boardToText([row({}), row({ rank: 2, name: "Free Agent", nflTeam: "", age: null, dynastyValue: null, draftedBy: "Team 3" })], {
      leagueName: "Dynasty", boardLabel: "Dynasty board · superflex values", exportedAt: "2026-11-14T10:00:00.000Z",
    });
    expect(text).toContain("Dynasty — Dynasty board · superflex values");
    expect(text).toContain("Exported 2026-11-14 · 2 players");
    expect(text).toContain("1. Josh Allen — QB1, BUF, age 30, value 9985");
    expect(text).toContain("2. Free Agent — QB2, FA, drafted by Team 3");
  });

  it("makes a safe file name", () => {
    expect(exportFileName("Cory's Dynasty League!!", "2026-11-14T10:00:00Z")).toBe("cory-s-dynasty-league-draft-board-2026-11-14.csv");
    expect(exportFileName("***", "2026-11-14")).toBe("league-draft-board-2026-11-14.csv");
  });
});
