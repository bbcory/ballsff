import { describe, expect, it } from "vitest";

import { bigMoment, featureFromHighlight, fantasyRows, gameInterest, momentHero, pullRows, scoresPost } from "@/lib/app-post-builders";

const G = (o: Partial<Parameters<typeof gameInterest>[0]>) => ({ sport: "nba", away: "AAA", home: "BBB", awayScore: 100, homeScore: 99, status: "post", detail: "", period: 4, start: null, awayRank: null, homeRank: null, leaders: [], ...o });

describe("big moments", () => {
  const r = (sport: string, stats: Record<string, number>, bb = 70) => bigMoment(sport, stats, bb)?.reason ?? null;
  it("reads basketball box scores the way fans do", () => {
    expect(r("nba", { pts: 50, reb: 9, ast: 7 })).toBe("50-point night");
    expect(r("nba", { pts: 9, reb: 12, ast: 5, stl: 7, blk: 5 })).toBe("5x5 game");
    expect(r("nba", { pts: 26, reb: 11, ast: 12 })).toBe("Monster triple-double");
    expect(r("nba", { pts: 14, reb: 12, ast: 10 })).toBeNull();
    expect(r("nba", { pts: 18, reb: 15, ast: 12 })).toBe("Monster triple-double");
    expect(r("nba", { pts: 20, reb: 13, ast: 12 })).toBe("Triple-double");
    expect(r("nba", { pts: 22, reb: 21 })).toBe("20-20 game");
    expect(r("nba", { pts: 12, reb: 8, stl: 4, blk: 7 })).toBe("Defensive takeover");
    expect(r("nba", { pts: 38, fg3m: 8 })).toBe("Shooting clinic");
    expect(r("ncaam", { pts: 37 })).toBe("37-point night");
    expect(r("nba", { pts: 28 }, 93)).toBe("Elite BB Score");
    expect(r("nba", { pts: 28 }, 85)).toBeNull();
  });
  it("counts football touchdowns and combinations, not just yards", () => {
    expect(r("nfl", { rush_yd: 85, rush_td: 3, rec_yd: 25, rec_td: 1 })).toBe("Four-touchdown day");
    expect(r("nfl", { rush_yd: 70, rush_td: 3, rec_yd: 40 })).toBe("Three-touchdown day");
    expect(r("nfl", { rush_yd: 60, rush_td: 3 })).toBeNull();
    expect(r("nfl", { pass_yd: 340, pass_td: 4, pass_int: 0 })).toBe("Flawless air show");
    expect(r("nfl", { pass_yd: 250, pass_td: 3, rush_td: 2 })).toBe("Dual-threat takeover");
    expect(r("nfl", { rush_yd: 190 })).toBe("190 rushing yards");
    expect(r("nfl", { rec: 14, rec_yd: 125 })).toBe("14 catches");
    expect(r("nfl", { tackles: 8, sacks: 3 })).toBe("3-sack game");
    expect(r("nfl", { def_int: 1, def_td: 1 })).toBe("Pick-six day");
    expect(r("ncaaf", { rush_yd: 190 })).toBeNull();
  });
  it("covers hockey, baseball and soccer with context", () => {
    expect(r("nhl", { g: 3 })).toBe("Hat trick");
    expect(r("nhl", { g: 2, a: 2 })).toBe("Two and two");
    expect(r("nhl", { saves: 38, goals_against: 0, shutout: 1 })).toBe("38-save shutout");
    expect(r("mlb", { hr: 2, rbi: 6 })).toBe("6 RBI");
    expect(r("mlb", { hr: 2, rbi: 5, h: 3 })).toBe("Two homers, five driven in");
    expect(r("mlb", { h: 4, hr: 1, rbi: 4 })).toBe("Four hits and a homer");
    expect(r("mlb", { ip: 9, h_allowed: 0, bb_allowed: 0, er: 0, k: 11 })).toBe("Perfect game");
    expect(r("mlb", { ip: 7, er: 0, k: 10 })).toBe("Dominant start");
    expect(r("soccer", { goals: 2, assists: 1 })).toBe("Brace and an assist");
    expect(r("soccer", { saves: 9, clean_sheet: 1 })).toBe("9-save clean sheet");
  });
  it("makes the moment's own number the giant one", () => {
    const m = bigMoment("nba", { pts: 9, reb: 12, ast: 5, stl: 7, blk: 5 }, 91)!;
    const h = momentHero({ name: "Victor", team: "SAS", headline: "9 pts · 12 reb · 5 ast", bb: 91 }, m, "Final: SAS 110, DEN 104");
    expect(h).toMatchObject({ heat: "On fire", stat: "12", unit: "STL + BLK", score: 91 });
    expect(h.chips[0]).toBe("5x5 game");
  });
});

describe("app posts", () => {
  it("shows close and overtime finals first and mixes sports", () => {
    const games = [G({ away: "BLW", awayScore: 130, homeScore: 90 }), G({ away: "OT1", period: 5 }), G({ sport: "nhl", away: "HKY", awayScore: 3, homeScore: 2, period: 4 }), G({ status: "pre", away: "PRE" })];
    const out = scoresPost(games);
    expect(out.map((g) => g.away)).toEqual(["OT1", "HKY", "BLW"]);
    expect(out[0]!.status).toBe("Final/OT");
  });
  it("lists hot fantasy players with one per team and no repeats", () => {
    const P = (id: string, team: string, season: number, last5: number) => ({ id, name: id, team, pos: ["PG"], injury: "", season, last5, gp: 10, rostered: 30, proj: season });
    const r = fantasyRows("fan_hot", [P("a", "DAL", 30, 40), P("b", "DAL", 20, 30), P("c", "LAL", 20, 26), P("d", "BOS", 20, 21)], new Set(["c"]));
    expect(r.ids).toEqual(["a"]);
    expect(r.rows[0]!.tag).toBe("+10.0");
  });
  it("turns a What's New line into a feature post and pulls into rows without usernames", () => {
    const f = featureFromHighlight("Player Cards: collect any NFL or NBA player. Cards level up from real games | /cards");
    expect(f).toEqual({ headline: "Player Cards", bullets: ["collect any NFL or NBA player", "Cards level up from real games"], path: "/cards" });
    expect(pullRows([{ name: "A", team: "KC", finish: "black", finishLabel: "Black 1/1", serial: 1, printRun: 1, setName: "Set 3", cardType: "base", bbScore: 90 }])[0]).toMatchObject({ value: "1/1", tag: "BLACK 1/1" });
  });
});
