import { describe, expect, it } from "vitest";
import { canFill, fantasyPoints, FANTASY_SPORTS, isDailySport, positionFilters } from "@/lib/fantasy-sports";
import { inningsValue, mapPositions, parseDetailList, parseSummary } from "@/lib/daily-feeds.server";
import { dayAdjusted, playValue, rankGroups } from "@/lib/hoops.server";

const player = (over: Partial<{ id: string; positions: string[]; proj: number; injury: string | null; gp: number }>) => ({
  id: "1", name: "P", team: "BOS", positions: ["C"], headshot: null, injury: null, avg: {}, proj: 10, value: 10, gp: 60, age: 27, experience: 5, rank: 1, ...over,
});

describe("daily sport registry", () => {
  it("treats basketball, hockey and baseball as daily sports", () => {
    expect(["nba", "nhl", "mlb"].every(isDailySport)).toBe(true);
    expect(isDailySport("nfl")).toBe(false);
    expect(FANTASY_SPORTS.nhl.available && FANTASY_SPORTS.mlb.available).toBe(true);
  });

  it("slot eligibility follows standard hockey and baseball rules", () => {
    expect(canFill("nhl", "UTIL", ["D"])).toBe(true);
    expect(canFill("nhl", "UTIL", ["G"])).toBe(false);
    expect(canFill("mlb", "P", ["RP"])).toBe(true);
    expect(canFill("mlb", "UTIL", ["SP"])).toBe(false);
    expect(canFill("mlb", "OF", ["OF"])).toBe(true);
    expect(positionFilters("mlb")).toContain("SP");
  });

  it("scores hockey and baseball points with the default weights", () => {
    expect(fantasyPoints({ g: 1, a: 2, sog: 5 }, FANTASY_SPORTS.nhl.defaultPoints)).toBe(9);
    expect(fantasyPoints({ hr: 1, r: 1, rbi: 2 }, FANTASY_SPORTS.mlb.defaultPoints)).toBe(7);
    expect(fantasyPoints({ ip: 6, pk: 7, w: 1, er: 2, ha: 5, pbb: 1 }, FANTASY_SPORTS.mlb.defaultPoints)).toBe(20);
  });
});

describe("feed parsing", () => {
  it("maps feed positions", () => {
    expect(mapPositions("mlb", "CF")).toEqual(["OF"]);
    expect(mapPositions("nhl", "L")).toEqual(["LW"]);
    expect(mapPositions("nhl", "G")).toEqual(["G"]);
  });

  it("reads innings and box-score note lists", () => {
    expect(inningsValue("5.1")).toBeCloseTo(5 + 1 / 3);
    expect(parseDetailList("B. Montgomery (1, Sabrowski), Murakami 2 (4)")).toEqual([
      { name: "B. Montgomery", count: 1 },
      { name: "Murakami", count: 2 },
    ]);
  });

  it("credits baseball extra-base hits and pitcher decisions", () => {
    const sum = {
      header: { competitions: [{ status: { type: { state: "post" } }, competitors: [] }] },
      boxscore: {
        teams: [{ team: { abbreviation: "CHW" }, details: [{ name: "battingDetails", stats: [{ name: "doubles", displayValue: "Teel (3, Kay)" }] }] }],
        players: [{
          team: { abbreviation: "CHW" },
          statistics: [
            { type: "batting", labels: ["H-AB", "AB", "R", "H", "RBI", "HR", "BB", "K"], athletes: [{ athlete: { id: "9", displayName: "Kyle Teel", firstName: "Kyle", lastName: "Teel" }, stats: ["2-4", "4", "1", "2", "1", "0", "0", "1"] }] },
            { type: "pitching", labels: ["IP", "H", "R", "ER", "BB", "K"], athletes: [{ athlete: { id: "7" }, starter: true, notes: [{ type: "pitchingDecision", text: "W, 4-2" }], stats: ["6.0", "4", "2", "2", "1", "8"] }] },
          ],
        }],
      },
    };
    const lines = parseSummary("mlb", sum);
    const bat = lines.find((l) => l.playerId === "9")!.stats;
    expect(bat).toMatchObject({ b1: 1, b2: 1, h: 2 });
    expect(lines.find((l) => l.playerId === "7")!.stats).toMatchObject({ ip: 6, pk: 8, w: 1 });
  });

  it("gives the hockey win to the goalie with the most ice time", () => {
    const sum = {
      header: { competitions: [{ status: { type: { state: "post" } }, competitors: [{ winner: true, team: { abbreviation: "BOS" } }] }] },
      boxscore: { players: [{ team: { abbreviation: "BOS" }, statistics: [{ name: "goalies", labels: ["GA", "SA", "SV", "TOI"], athletes: [{ athlete: { id: "30" }, stats: ["0", "25", "25", "60:00"] }] }] }] },
    };
    expect(parseSummary("nhl", sum)[0]!.stats).toMatchObject({ w: 1, so: 1, sv: 25 });
  });
});

describe("daily projections", () => {
  it("only projects baseball starters on days they're the probable", () => {
    const sp = player({ id: "55", positions: ["SP"], proj: 15 });
    expect(dayAdjusted("mlb", sp, { probables: ["55"] })).toBe(15);
    expect(dayAdjusted("mlb", sp, { probables: ["99"] })).toBe(0);
    expect(dayAdjusted("mlb", player({ positions: ["OF"], proj: 3 }), { probables: ["99"] })).toBe(3);
  });

  it("zeroes injured players and players without a game", () => {
    expect(dayAdjusted("nhl", player({ injury: "Out" }), {})).toBe(0);
    expect(dayAdjusted("nhl", player({}), undefined)).toBe(0);
  });

  it("keeps season value comparable across positions", () => {
    expect(playValue("nba", { proj: 30, gp: 2, positions: ["PG"] })).toBe(30);
    const ace = playValue("mlb", { proj: 18, gp: 30, positions: ["SP"] });
    const bat = playValue("mlb", { proj: 3.5, gp: 155, positions: ["OF"] });
    expect(ace).toBeLessThan(bat * 1.5);
    expect(playValue("nhl", { proj: 6, gp: 3, positions: ["D"] })).toBeLessThan(3);
    expect(rankGroups("nhl").groupOf(["G"])).toBe("G");
  });
});
