import { describe, expect, it } from "vitest";
import { ceremonyOrder, finaleAwards, gameWinner, playoffOutcomes, type PlayoffGameIn } from "../src/lib/season-finale";
import { buildSeasonWraps, pickArchetype } from "../src/lib/season-wrap";
import type { SuperlativesInput } from "../src/lib/superlatives";

const teams = ["a", "b", "c", "d", "e", "f"];
const names = new Map(teams.map((t) => [t, t.toUpperCase()]));
const seeds = teams.slice(0, 4).map((t, i) => ({ teamId: t, seed: i + 1, bracket: "championship" }));

function g(week: number, round: string, h: string, hp: number, a: string, ap: number, final = true): PlayoffGameIn {
  return { week, round, final, home: { id: h, seed: teams.indexOf(h) + 1, points: hp }, away: { id: a, seed: teams.indexOf(a) + 1, points: ap } };
}

describe("playoff outcomes", () => {
  const games = [g(15, "Semifinal", "a", 100, "d", 120), g(15, "Semifinal", "b", 130, "c", 90), g(16, "Championship", "b", 110, "d", 111)];
  const out = playoffOutcomes(seeds, games, teams);

  it("finds the champion and runner-up from the final", () => {
    expect(out.champion).toBe("d");
    expect(out.runnerUp).toBe("b");
    expect(out.byTeam.get("d")?.label).toBe("Champion");
    expect(out.byTeam.get("d")?.wins).toBe(2);
  });
  it("labels the rest", () => {
    expect(out.byTeam.get("a")?.label).toBe("Lost in the Semifinal");
    expect(out.byTeam.get("a")?.eliminatedBy).toBe("d");
    expect(out.byTeam.get("e")?.status).toBe("missed");
  });
  it("has no champion until the final is final", () => {
    const open = playoffOutcomes(seeds, [games[0]!, games[1]!, g(16, "Championship", "b", 50, "d", 40, false)], teams);
    expect(open.champion).toBeNull();
  });
  it("ties go to the home (higher) seed", () => {
    expect(gameWinner(g(15, "Semifinal", "a", 100, "d", 100))).toBe("a");
  });

  it("builds finale awards: Cinderella, Early Exit, Regular Season Champ, Basement", () => {
    const standings = teams.map((t, i) => ({ teamId: t, w: 10 - i, l: 3 + i, t: 0, pf: 1500 - i * 50 }));
    const fin = finaleAwards({ names, standings, outcomes: out.byTeam, champion: out.champion, runnerUp: out.runnerUp, finalGame: out.finalGame });
    const keys = fin.map((f) => f.key);
    expect(keys).toEqual(expect.arrayContaining(["champion", "runner-up", "reg-champ", "basement", "cinderella", "early-exit", "playoff-high"]));
    expect(fin.find((f) => f.key === "cinderella")?.teamId).toBe("d");
    expect(fin.find((f) => f.key === "early-exit")?.teamId).toBe("a");
    expect(fin.find((f) => f.key === "basement")?.teamId).toBe("f");
    expect(fin.find((f) => f.key === "champion")?.detail).toContain("111.0–110.0");

    const order = ceremonyOrder([], fin);
    expect(order.at(-1)?.key).toBe("champion");
    expect(order.findIndex((e) => e.key === "basement")).toBeLessThan(order.findIndex((e) => e.key === "reg-champ"));
    expect(order.find((e) => e.key === "reg-champ")?.points).toBe(150);
  });
});

describe("season wraps", () => {
  // 4 teams, 3 regular weeks, round-robin; a scores most, b is unlucky.
  const scores: Record<string, number[]> = { a: [140, 130, 150], b: [120, 125, 119], c: [100, 126, 90], d: [80, 85, 118] };
  const games = [
    { week: 1, home: "a", away: "b" }, { week: 1, home: "c", away: "d" },
    { week: 2, home: "a", away: "c" }, { week: 2, home: "b", away: "d" },
    { week: 3, home: "a", away: "d" }, { week: 3, home: "b", away: "c" },
  ];
  const input: SuperlativesInput = {
    teams: ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase() })), weeks: [1, 2, 3], games,
    score: (t, w) => ({ actual: scores[t]![w - 1]!, projected: 110 }), lineup: () => null,
    facts: new Map(), slots: [], draft: [], trades: [], acquisitions: [], whatIf: [],
  };
  const pseeds = [{ teamId: "a", seed: 1, bracket: "championship" }, { teamId: "b", seed: 2, bracket: "championship" }];
  const po = playoffOutcomes(pseeds, [], ["a", "b", "c", "d"]);
  const standings = [
    { teamId: "a", w: 3, l: 0, t: 0, pf: 420 }, { teamId: "b", w: 2, l: 1, t: 0, pf: 364 },
    { teamId: "c", w: 1, l: 2, t: 0, pf: 316 }, { teamId: "d", w: 0, l: 3, t: 0, pf: 283 },
  ];
  const { teams: wraps, league } = buildSeasonWraps({
    season: 2026, leagueName: "Test", sport: "nfl", teams: ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase(), logo: null })),
    input, regularWeeks: 3, outcomes: po.byTeam, awards: [], ceremony: [], standings,
  });

  it("records, ranks and points", () => {
    expect(wraps["a"]?.record).toEqual({ w: 3, l: 0, t: 0 });
    expect(wraps["a"]?.pfRank).toBe(1);
    expect(wraps["d"]?.rank).toBe(4);
    expect(wraps["a"]?.bestWeek?.pts).toBe(150);
    expect(wraps["d"]?.worstWeek?.pts).toBe(80);
  });
  it("luck and rival", () => {
    expect(wraps["a"]?.luck.allPlayW).toBe(9);
    expect(wraps["a"]?.rival).not.toBeNull();
    expect(wraps["a"]?.biggestWin?.margin).toBeGreaterThan(0);
  });
  it("league story", () => {
    expect(league.highestWeek?.pts).toBe(150);
    expect(league.closestGame?.margin).toBeGreaterThan(0);
    expect(league.standings[0]?.teamId).toBe("a");
  });
  it("manager types", () => {
    expect(pickArchetype({ moves: 0, medianMoves: 4, trades: 0, luck: 0, pfRank: 3, teams: 10, sd: 10, avgSd: 10, benchShare: null, champion: true, closeW: 0, closeL: 0 }).key).toBe("closer");
    expect(pickArchetype({ moves: 0, medianMoves: 4, trades: 0, luck: -2.5, pfRank: 3, teams: 10, sd: 10, avgSd: 10, benchShare: null, champion: false, closeW: 0, closeL: 0 }).key).toBe("snakebit");
    expect(pickArchetype({ moves: 1, medianMoves: 6, trades: 0, luck: 0, pfRank: 4, teams: 10, sd: 10, avgSd: 10, benchShare: null, champion: false, closeW: 0, closeL: 0 }).key).toBe("autopilot");
  });
});
