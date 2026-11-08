import { describe, expect, it } from "vitest";

import { appPostSchema, bigMoment, featureFromHighlight, fantasyRows, gameInterest, momentHero, pullRows, scoresPost } from "@/lib/app-posts";

const G = (o: Partial<Parameters<typeof gameInterest>[0]>) => ({ sport: "nba", away: "AAA", home: "BBB", awayScore: 100, homeScore: 99, status: "post", detail: "", period: 4, start: null, awayRank: null, homeRank: null, leaders: [], ...o });

describe("big moments", () => {
  it("flags milestones in every sport and rare BB Scores", () => {
    expect(bigMoment("nba", { pts: 50, reb: 9, ast: 7 }, 88)).toBe("50-point night");
    expect(bigMoment("nba", { pts: 26, reb: 11, ast: 12 }, 80)).toBe("Triple-double");
    expect(bigMoment("nhl", { g: 3, a: 0 }, 70)).toBe("Hat trick");
    expect(bigMoment("mlb", { hr: 3 }, 70)).toBe("Three-homer game");
    expect(bigMoment("nfl", { rush_yd: 190 }, 70)).toBe("190 rushing yards");
    expect(bigMoment("nba", { pts: 28 }, 93)).toBe("Elite BB Score");
    expect(bigMoment("nba", { pts: 28 }, 85)).toBeNull();
  });
  it("builds the hero from the graded headline", () => {
    const h = momentHero({ name: "Luka Doncic", team: "DAL", headline: "50 pts · 9 reb · 7 ast", bb: 97 }, "50-point night", "Final: DAL 128, LAL 122");
    expect(h).toMatchObject({ heat: "Historic", stat: "50", unit: "PTS", score: 97 });
    expect(h.chips).toEqual(["50-point night", "9 reb", "7 ast"]);
    expect(appPostSchema.safeParse({ kind: "app_post", type: "moment", sport: "nba", headline: "x", kicker: "y", caption: "", cta: "z", hero: h }).success).toBe(true);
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
