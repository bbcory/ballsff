import { describe, expect, it } from "vitest";
import {
  PLAYOFF_ROSTER_SIZE,
  appWeekForEspnPost,
  bracketPlan,
  bracketState,
  canAddPlayer,
  eliminated,
  espnPostWeek,
  expectedGames,
  matchupsForWeek,
  playoffDraftOrder,
  playoffPayouts,
  playsInWeek,
  seedTeams,
  sleeperPostWeek,
  startWindowOpen,
  type FieldTeam,
  type NflPlayoffGame,
  type PlayoffWeek,
  type Scores,
} from "../src/lib/playoff-league";

const teams = (n: number) => Array.from({ length: n }, (_, i) => `t${i + 1}`);

/** Every team scores its seed's inverse each week (higher seed always wins), with overrides. */
function scores(seeded: string[], over: Record<string, Partial<Record<PlayoffWeek, number>>> = {}): Scores {
  const m: Scores = new Map();
  seeded.forEach((t, i) => m.set(t, { 19: 100 - i, 20: 100 - i, 21: 100 - i, 22: 100 - i, ...over[t] }));
  return m;
}

const FIELD: FieldTeam[] = [
  ["KC", 1], ["BUF", 2], ["BAL", 3], ["HOU", 4], ["LAC", 5], ["PIT", 6], ["DEN", 7],
].map(([team, seed]) => ({ team: team as string, seed: seed as number, conference: "AFC" as const }))
  .concat([["DET", 1], ["PHI", 2], ["LAR", 3], ["TB", 4], ["MIN", 5], ["WAS", 6], ["GB", 7]].map(([team, seed]) => ({ team: team as string, seed: seed as number, conference: "NFC" as const })));

describe("weeks", () => {
  it("maps app weeks 19–22 to ESPN (skipping the Pro Bowl) and Sleeper", () => {
    expect([19, 20, 21, 22].map((w) => espnPostWeek(w as PlayoffWeek))).toEqual([1, 2, 3, 5]);
    expect([19, 20, 21, 22].map((w) => sleeperPostWeek(w as PlayoffWeek))).toEqual([1, 2, 3, 4]);
    expect([1, 2, 3, 4, 5].map(appWeekForEspnPost)).toEqual([19, 20, 21, null, 22]);
  });
  it("has a 14-player default roster", () => expect(PLAYOFF_ROSTER_SIZE).toBe(14));
});

describe("bracket plan", () => {
  it("fits 4, 8 and 10 teams into four NFL weeks with a two-week final for 4–8", () => {
    expect(bracketPlan(4).rounds.map((r) => r.weeks)).toEqual([[19, 20], [21, 22]]);
    expect(bracketPlan(8).rounds.map((r) => r.name)).toEqual(["Quarterfinal", "Semifinal", "Championship"]);
    expect(bracketPlan(8).rounds.at(-1)!.weeks).toEqual([21, 22]);
    expect(bracketPlan(10).rounds).toHaveLength(4);
    expect(bracketPlan(2).size).toBe(4); // clamped up to 4
  });
});

describe("seeding and draft order", () => {
  it("keeps standings order and puts newcomers after, in a fixed order", () => {
    const s = seedTeams(["a", "b", "c", "d"], ["d", "x", "b", "y"], "L1");
    expect(s.slice(0, 2)).toEqual(["b", "d"]);
    expect(new Set(s.slice(2))).toEqual(new Set(["x", "y"]));
    expect(seedTeams(["a", "b", "c", "d"], ["d", "x", "b", "y"], "L1")).toEqual(s);
  });
  it("drafts in reverse seed order", () => expect(playoffDraftOrder(["a", "b", "c"])).toEqual(["c", "b", "a"]));
});

describe("8-team bracket", () => {
  const s = teams(8);
  it("pairs 1v8, 4v5, 2v7, 3v6 and leaves later rounds blank until round 1 is done", () => {
    const st = bracketState(s, scores(s), []);
    const r1 = st.matchups.filter((m) => m.kind === "bracket");
    expect(r1.map((m) => `${m.homeSeed}v${m.awaySeed}`)).toEqual(["1v8", "4v5", "2v7", "3v6"]);
    expect(r1.every((m) => m.winner === null)).toBe(true);
    expect(st.matchups.some((m) => m.round === "Semifinal")).toBe(false);
  });
  it("advances winners, sums the two-week final, and places everyone", () => {
    // Seed 8 upsets seed 1 in round 1; in the final, seed 2 wins on the Super Bowl week.
    const sc = scores(s, { t8: { 19: 150, 20: 150, 21: 120, 22: 10 }, t2: { 21: 90, 22: 90 } });
    const st = bracketState(s, sc, [19, 20, 21, 22]);
    expect(st.matchups.find((m) => m.key === "b0-0")!.winner).toBe("t8");
    const final = st.matchups.find((m) => m.round === "Championship")!;
    expect(final.weeks).toEqual([21, 22]);
    expect(st.champion).toBe("t2"); // 180 vs 130
    expect(st.runnerUp).toBe("t8");
    expect(st.places.slice(0, 2)).toEqual(["t2", "t8"]);
    expect(st.places).toHaveLength(8);
    expect(st.third).not.toBeNull();
    expect(st.mostPoints).toBe("t8");
  });
  it("gives a tie to the higher seed", () => {
    const sc = scores(s, { t1: { 19: 50 }, t8: { 19: 50 } });
    expect(bracketState(s, sc, [19]).matchups.find((m) => m.key === "b0-0")!.winner).toBe("t1");
  });
  it("gives round 1 losers consolation games in later weeks", () => {
    const st = bracketState(s, scores(s), [19]);
    const w20 = matchupsForWeek(st, 20);
    expect(w20.filter((m) => m.kind === "consolation")).toHaveLength(2);
    expect(w20.filter((m) => m.kind === "bracket")).toHaveLength(2);
    // every team has a game in week 20
    expect(new Set(w20.flatMap((m) => [m.home, m.away])).size).toBe(8);
  });
});

describe("odd fields", () => {
  it("6 teams: #1 and #2 get round 1 byes and rest that week", () => {
    const s = teams(6);
    const st = bracketState(s, scores(s), []);
    expect(st.byes["Quarterfinal"]).toEqual(["t1", "t2"]);
    const w19 = matchupsForWeek(st, 19);
    expect(w19.filter((m) => m.kind === "bracket").map((m) => `${m.homeSeed}v${m.awaySeed}`)).toEqual(["4v5", "3v6"]);
    expect(w19.some((m) => m.home === "t1" || m.away === "t1")).toBe(false);
  });
  it("4 teams: two rounds of two weeks each", () => {
    const s = teams(4);
    const st = bracketState(s, scores(s), [19, 20, 21, 22]);
    expect(st.champion).toBe("t1");
    expect(st.places).toEqual(["t1", "t2", "t3", "t4"]);
  });
  it("10 teams: 7v10 and 8v9 play in, then an 8-team bracket", () => {
    const s = teams(10);
    const st = bracketState(s, scores(s), [19, 20, 21, 22]);
    const r1 = st.matchups.filter((m) => m.round === "Round 1");
    expect(r1.map((m) => `${m.homeSeed}v${m.awaySeed}`).sort()).toEqual(["7v10", "8v9"]);
    expect(st.champion).toBe("t1");
    expect(st.places).toHaveLength(10);
  });
});

describe("NFL field", () => {
  const games: NflPlayoffGame[] = [
    { week: 19, home: "BUF", away: "DEN", homeScore: 20, awayScore: 24 },
    { week: 19, home: "BAL", away: "PIT", homeScore: 30, awayScore: 10 },
    { week: 19, home: "HOU", away: "LAC", homeScore: null, awayScore: null },
  ];
  it("tracks who's out and when", () => {
    const out = eliminated(games);
    expect([...out.entries()]).toEqual([["BUF", 19], ["PIT", 19]]);
    expect(canAddPlayer("BUF", FIELD, out)).toBe(false);
    expect(canAddPlayer("DEN", FIELD, out)).toBe(true);
    expect(canAddPlayer("NYJ", FIELD, out)).toBe(false);
  });
  it("knows #1 seeds have a Wild Card bye and losers stop playing", () => {
    const out = eliminated(games);
    expect(playsInWeek("KC", 19, FIELD, out)).toBe(false);
    expect(playsInWeek("KC", 20, FIELD, out)).toBe(true);
    expect(playsInWeek("BUF", 19, FIELD, out)).toBe(true);
    expect(playsInWeek("BUF", 20, FIELD, out)).toBe(false);
  });
  it("expects #1 seeds to play more games than #7 seeds, and reach odds add up", () => {
    const e = expectedGames(FIELD);
    expect(e.get("KC")!.reach[19]).toBe(0);
    expect(e.get("KC")!.games).toBeGreaterThan(e.get("DEN")!.games);
    const sbOdds = [...e.values()].reduce((n, v) => n + v.reach[22], 0);
    expect(sbOdds).toBeCloseTo(2, 6);
    const afcConf = FIELD.filter((f) => f.conference === "AFC").reduce((n, f) => n + e.get(f.team)!.reach[21], 0);
    expect(afcConf).toBeCloseTo(2, 6);
  });
  it("counts finished games as certain", () => {
    const e = expectedGames(FIELD, new Map(), eliminated(games));
    expect(e.get("BUF")!.reach[20]).toBeCloseTo(0, 6);
    expect(e.get("DEN")!.reach[20]).toBeCloseTo(1, 6);
  });
});

describe("payouts and timing", () => {
  it("pays bracket wins as they happen and places once it's over", () => {
    const s = teams(8);
    const mid = playoffPayouts("L", bracketState(s, scores(s), [19]));
    expect(mid).toHaveLength(4);
    expect(mid.every((p) => p.amount === 75)).toBe(true);
    const end = playoffPayouts("L", bracketState(s, scores(s), [19, 20, 21, 22]));
    expect(end.find((p) => p.reason === "playoff_league_champion")).toMatchObject({ team: "t1", amount: 500, ref: "L:champion" });
    expect(new Set(end.map((p) => p.ref)).size).toBe(end.length);
  });
  it("opens after the league's own season and closes at the first Wild Card kickoff", () => {
    const now = new Date("2027-01-12T12:00:00Z");
    expect(startWindowOpen({ leagueLastWeek: 17, nflWeek: 18, regularWeekDone: false, firstKickoff: "2027-01-16T21:30:00Z", now })).toBe(true);
    expect(startWindowOpen({ leagueLastWeek: 17, nflWeek: 17, regularWeekDone: false, firstKickoff: null, now })).toBe(false);
    expect(startWindowOpen({ leagueLastWeek: 17, nflWeek: 18, regularWeekDone: true, firstKickoff: "2027-01-10T21:30:00Z", now })).toBe(false);
  });
});

describe("ESPN standings → field", () => {
  it("reads 7 seeds a conference and rejects a broken payload", async () => {
    const { fieldFromStandings } = await import("../src/lib/playoff-league.server");
    const conf = (abbreviation: string, codes: string[]) => ({ abbreviation, standings: { entries: [...codes.map((c, i) => ({ team: { abbreviation: c }, stats: [{ name: "playoffSeed", value: i + 1 }] })), { team: { abbreviation: "NYJ" }, stats: [{ name: "playoffSeed", value: 12 }] }] } });
    const json = { children: [conf("AFC", ["KC", "BUF", "BAL", "HOU", "LAC", "PIT", "DEN"]), conf("NFC", ["DET", "PHI", "LAR", "TB", "MIN", "WSH", "GB"])] };
    const f = fieldFromStandings(json);
    expect(f).toHaveLength(14);
    expect(f.find((t) => t.seed === 1 && t.conference === "NFC")!.team).toBe("DET");
    expect(fieldFromStandings({ children: [json.children[0]] })).toEqual([]);
  });
});

describe("playoff draft board", () => {
  it("keeps only playoff teams, drops knocked-out teams, and rewards teams that go deep", async () => {
    const { playoffBoard } = await import("../src/lib/playoff-league");
    const e = expectedGames(FIELD);
    const players = [
      { id: "qb-kc", position: "QB", nflTeam: "KC", outlook: 22 },
      { id: "qb-den", position: "QB", nflTeam: "DEN", outlook: 22 },
      { id: "qb-nyj", position: "QB", nflTeam: "NYJ", outlook: 30 },
      { id: "qb-pit", position: "QB", nflTeam: "PIT", outlook: 15 },
      ...FIELD.slice(2, 12).map((f, i) => ({ id: `qb-${f.team}-${i}`, position: "QB", nflTeam: f.team, outlook: 14 })),
    ];
    const board = playoffBoard(players, FIELD, e, { teamCount: 8, starters: { QB: 1 } });
    expect(board.some((b) => b.player.id === "qb-nyj")).toBe(false);
    expect(board[0]!.player.id).toBe("qb-kc"); // same points, more expected games
    expect(board[0]!.wildCardBye).toBe(true);
    const out = playoffBoard(players, FIELD, e, { teamCount: 8, starters: { QB: 1 } }, new Map([["KC", 19 as PlayoffWeek]]));
    expect(out.some((b) => b.player.id === "qb-kc")).toBe(false);
  });
});

describe("current round", () => {
  it("moves on the Tuesday after a round's last game is final", async () => {
    const { playoffWeekNow, finishedWeeks, tuesdayAfter } = await import("../src/lib/playoff-league");
    // Monday night Wild Card game, Jan 18 2027 8:15 PM ET = Jan 19 01:15Z.
    expect(new Date(tuesdayAfter("2027-01-19T01:15:00Z")).toISOString()).toBe("2027-01-19T05:00:00.000Z");
    const g = [
      { week: 19, status: "post", kickoff: "2027-01-16T21:30:00Z" },
      { week: 19, status: "post", kickoff: "2027-01-19T01:15:00Z" },
      { week: 20, status: "pre", kickoff: "2027-01-23T21:30:00Z" },
    ];
    expect(playoffWeekNow(g, new Date("2027-01-19T04:00:00Z"))).toBe(19);
    expect(playoffWeekNow(g, new Date("2027-01-19T06:00:00Z"))).toBe(20);
    expect(playoffWeekNow([], new Date())).toBe(19);
    expect(finishedWeeks(20, g)).toEqual([19]);
    const sb = [19, 20, 21].map((week) => ({ week, status: "post", kickoff: "2027-01-01T00:00:00Z" })).concat([{ week: 22, status: "post", kickoff: "2027-02-14T23:30:00Z" }]);
    expect(playoffWeekNow(sb, new Date("2027-02-15T12:00:00Z"))).toBe(22);
    expect(finishedWeeks(22, sb)).toEqual([19, 20, 21, 22]);
  });
});
