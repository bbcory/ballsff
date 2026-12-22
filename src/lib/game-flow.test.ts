import { describe, expect, it } from "vitest";
import { gameFlow } from "./game-flow";

const p = (sequence: number, period: number, clock: string, awayScore: number, homeScore: number) => ({ sequence, period, clock, team: "", awayScore, homeScore });

describe("gameFlow", () => {
  const plays = [
    p(1, 1, "11:00", 2, 0),
    p(2, 1, "10:00", 2, 3),
    p(3, 1, "9:00", 5, 3),
    p(4, 1, "8:00", 7, 3),
    p(5, 1, "7:00", 10, 3),
    p(6, 1, "6:00", 12, 3),
  ];
  it("counts lead changes and biggest leads", () => {
    const f = gameFlow("nba", plays);
    expect(f.leadChanges).toBe(2);
    expect(f.biggest.away?.lead).toBe(9);
    expect(f.biggest.home?.lead).toBe(1);
  });
  it("finds the active run from the latest score", () => {
    const f = gameFlow("nba", plays);
    expect(f.active).toMatchObject({ team: "away", pts: 12, opp: 3, seconds: 300 });
  });
  it("needs two scores for a run (one touchdown is not a run)", () => {
    const nfl = [p(1, 1, "5:41", 7, 0), p(2, 1, "4:08", 7, 7), p(3, 2, "13:28", 10, 7), p(4, 2, "0:02", 10, 10)];
    expect(gameFlow("nfl", nfl, 3).runs).toEqual([]);
    const two = [p(1, 1, "5:41", 7, 0), p(2, 2, "10:00", 14, 0)];
    expect(gameFlow("nfl", two, 3).runs).toMatchObject([{ team: "away", pts: 14, opp: 0 }]);
  });
  it("starts from the first loaded play when older plays aren't loaded", () => {
    const late = [p(100, 2, "3:49", 44, 30), p(101, 2, "3:20", 44, 32), p(102, 2, "3:00", 44, 35), p(103, 2, "2:40", 44, 37), p(104, 2, "2:10", 44, 40)];
    const f = gameFlow("nba", late);
    // The 44-30 they started from is not a run; the 10-0 after it is.
    expect(f.runs).toMatchObject([{ team: "home", pts: 10, opp: 0 }]);
    expect(f.points[0]).toMatchObject({ diff: 14 });
    expect(gameFlow("nba", [...late, p(105, 2, "1:50", 44, 42)]).active).toMatchObject({ team: "home", pts: 12, opp: 0 });
  });
});

