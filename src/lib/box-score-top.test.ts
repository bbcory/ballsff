import { describe, expect, it } from "vitest";
import { footballPpr, topPerformers, type GraphicTable } from "./box-score-graphic";

const row = (athleteId: string, name: string, values: string[]) => ({ athleteId, name, detail: "", headshot: "", values });
const tables: GraphicTable[] = [
  { team: "KC", title: "Kansas City Passing", columns: ["C/ATT", "YDS", "TD", "INT"], rows: [row("qb", "QB One", ["20/30", "250", "2", "1"])] },
  { team: "KC", title: "Kansas City Rushing", columns: ["CAR", "YDS", "TD"], rows: [row("rb", "RB One", ["15", "80", "1"])] },
  { team: "KC", title: "Kansas City Receiving", columns: ["REC", "YDS", "TD"], rows: [row("wr", "WR One", ["8", "120", "1"]), row("rb", "RB One", ["3", "20", "0"])] },
  { team: "KC", title: "Kansas City Fumbles", columns: ["FUM", "LOST", "REC"], rows: [row("rb", "RB One", ["1", "1", "0"])] },
];

describe("top performers graphic", () => {
  it("scores standard PPR across categories", () => {
    expect(footballPpr(tables, "qb")).toBe(16);
    expect(footballPpr(tables, "rb")).toBe(17);
    expect(footballPpr(tables, "wr")).toBe(26);
  });
  it("ranks by PPR or by BB Score", () => {
    expect(topPerformers("nfl", tables, [], "ppr", 3).map((p) => p.athleteId)).toEqual(["wr", "rb", "qb"]);
    const grades = [{ athleteId: "qb", score: 90 }, { athleteId: "rb", score: 70 }, { athleteId: "wr", score: 80 }];
    expect(topPerformers("nfl", tables, grades, "bb", 2).map((p) => p.athleteId)).toEqual(["qb", "wr"]);
  });
});
