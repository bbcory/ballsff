import { describe, expect, it } from "vitest";
import { defenseStreams } from "@/lib/lab-boards";

const def = (team: string, week: number, ppg: number) => ({ id: team, pos: "DEF", team, week, ppg, games: 6 }) as never;
const intel = {
  allowed: [{ team: "NYG", pos: "DEF", season: 10, last3: null, games: 6 }, { team: "KC", pos: "DEF", season: 4, last3: null, games: 6 }],
  games: [{ week: 7, home: "PIT", away: "NYG" }, { week: 8, home: "KC", away: "PIT" }],
} as never;

describe("defense streams", () => {
  it("uses this week's projection, estimates later weeks and marks byes", () => {
    const [row] = defenseStreams([def("PIT", 9.5, 8)], intel, 7, 3, 2);
    expect(row!.cells[0]).toMatchObject({ opp: "NYG", proj: 9.5, source: "projection" });
    expect(row!.cells[1]).toMatchObject({ opp: "KC", home: false, proj: 5.6, source: "estimate" });
    expect(row!.cells[2]!.source).toBe("bye");
    expect(row!.window).toBe(15.1);
  });
});

describe("defense matchup rank", () => {
  it("ranks the offense that gives up the most to defenses as 1", () => {
    const [row] = defenseStreams([def("PIT", 9.5, 8)], intel, 7, 2, 1);
    expect(row!.cells[0]).toMatchObject({ opp: "NYG", oppRank: 1, oppOf: 2, oppAllowed: 10 });
    expect(row!.cells[1]).toMatchObject({ opp: "KC", oppRank: 2 });
  });
});
