/**
 * What a post may say depends on when it goes out (Dec 20, 2026). A Week 15 like the real one: Thursday night,
 * two Saturday games, Sunday at 1, 4:25 and 8:20, Monday night.
 */
import { describe, expect, it } from "vitest";

import { finishedWeek, fullRecapWeek, gameState, gameWindow, recapWeek, seasonCohort, settledAt, upcomingAt, weekProgress } from "../src/lib/post-agent-timing";

const et = (s: string) => Date.parse(`${s}-05:00`);
const KICK: Record<string, string> = {
  SF: "2026-12-18T01:15:00Z", LAC: "2026-12-18T01:15:00Z",           // Thu 8:15 PM ET
  SEA: "2026-12-19T22:00:00Z", PHI: "2026-12-19T22:00:00Z",          // Sat 5:00 PM
  CHI: "2026-12-20T01:20:00Z", BUF: "2026-12-20T01:20:00Z",          // Sat 8:20 PM
  CIN: "2026-12-20T18:00:00Z", CAR: "2026-12-20T18:00:00Z",          // Sun 1:00 PM
  IND: "2026-12-20T18:00:00Z", TEN: "2026-12-20T18:00:00Z",
  DAL: "2026-12-20T21:25:00Z", LA: "2026-12-20T21:25:00Z",           // Sun 4:25 PM
  DET: "2026-12-21T01:20:00Z", MIN: "2026-12-21T01:20:00Z",          // Sun 8:20 PM
  NE: "2026-12-22T01:15:00Z", KC: "2026-12-22T01:15:00Z",            // Mon 8:15 PM
};
const GAMES = [["SF", "LAC"], ["SEA", "PHI"], ["CHI", "BUF"], ["CIN", "CAR"], ["IND", "TEN"], ["DAL", "LA"], ["DET", "MIN"], ["NE", "KC"]].map(([away, home]) => ({ week: 15, away: away!, home: home! }));
const players = Object.entries(KICK).map(([team, kickoff]) => ({ team, kickoff, id: team }));
const pool = (builtAt: string, week = 15) => ({ week, builtAt: new Date(et(builtAt)).toISOString(), players: week === 15 ? players : players.map((p) => ({ ...p, kickoff: null })) });
const intel = (lastWeek: number) => ({ lastWeek, games: GAMES });
const P = (team: string) => players.find((p) => p.team === team)!;

describe("gameState", () => {
  it("upcoming only when kickoff is well after the post", () => {
    const t = { dataAt: et("2026-12-20T05:00"), postAt: et("2026-12-20T09:46") };
    expect(gameState(P("CIN"), t)).toBe("upcoming");
    expect(gameState(P("DET"), t)).toBe("upcoming");
    // The 8:14 PM take is six minutes before Sunday night's kickoff: not "upcoming".
    expect(gameState(P("DET"), { dataAt: et("2026-12-20T14:30"), postAt: et("2026-12-20T20:14") })).toBe("unsettled");
  });
  it("done once the game was over before the data was built", () => {
    const t = { dataAt: et("2026-12-20T05:00"), postAt: et("2026-12-20T09:46") };
    expect(gameState(P("SF"), t)).toBe("done");
    expect(gameState(P("BUF"), t)).toBe("done");   // Sat 8:20 PM + 4.5 h = 12:50 AM
    expect(gameState(P("BUF"), { dataAt: et("2026-12-20T00:30"), postAt: et("2026-12-20T09:46") })).toBe("unsettled");
  });
  it("unsettled while a game is on, or kicks off between the data and the post", () => {
    // Written 1:42 PM Sunday for 7:42 PM: the 1 PM games are on, the 4:25 games kick off before it posts.
    const t = { dataAt: et("2026-12-20T13:30"), postAt: et("2026-12-20T19:42") };
    expect(gameState(P("CIN"), t)).toBe("unsettled");
    expect(gameState(P("DAL"), t)).toBe("unsettled");
    expect(gameState(P("SF"), t)).toBe("done");
    expect(gameState(P("NE"), t)).toBe("upcoming");
    // Sunday night kicks off 38 minutes after it posts: too close to call "upcoming".
    expect(gameState(P("DET"), t)).toBe("unsettled");
    expect(settledAt(players, t).map((p) => p.team).sort()).toEqual(["BUF", "CHI", "KC", "LAC", "NE", "PHI", "SEA", "SF"]);
    expect(upcomingAt(players, t).map((p) => p.team).sort()).toEqual(["KC", "NE"]);
  });
  it("a bye is idle, and a game with no time yet could be any time that day", () => {
    expect(gameState({ kickoff: null }, { dataAt: 0, postAt: 1 })).toBe("idle");
    const tbd = "2026-12-27T05:00:00Z";   // midnight Eastern = no time set
    expect(gameWindow(tbd)![1] - gameWindow(tbd)![0]).toBeGreaterThan(24 * 3_600_000);
    expect(gameState({ kickoff: tbd }, { dataAt: et("2026-12-26T10:00"), postAt: et("2026-12-26T16:00") })).toBe("upcoming");
    expect(gameState({ kickoff: tbd }, { dataAt: et("2026-12-27T08:00"), postAt: et("2026-12-27T12:00") })).toBe("unsettled");
  });
});

describe("which week a post is about", () => {
  it("Wednesday: nothing of Week 15 played, so everything is about Week 14", () => {
    const p = pool("2026-12-16T09:00"), i = intel(14);
    expect(weekProgress(p, i)).toEqual({ games: 8, done: 0 });
    expect(finishedWeek(p, i)).toBe(14);
    expect(recapWeek(p, i)).toBe(14);
    expect(fullRecapWeek(p, i)).toBe(14);
  });
  it("Friday and Sunday morning: last weekend is old news, this one hasn't happened", () => {
    for (const at of ["2026-12-18T09:00", "2026-12-20T07:41"]) {
      const p = pool(at), i = intel(15);   // lastWeek already says 15 once Thursday's game is in
      expect(finishedWeek(p, i)).toBe(14);
      expect(recapWeek(p, i)).toBeNull();
      expect(fullRecapWeek(p, i)).toBeNull();
    }
  });
  it("Monday morning: the weekend recap is Week 15, the season still runs through Week 14", () => {
    const p = pool("2026-12-21T03:00"), i = intel(15);
    expect(weekProgress(p, i)).toEqual({ games: 8, done: 7 });
    expect(recapWeek(p, i)).toBe(15);
    expect(finishedWeek(p, i)).toBe(14);
    expect(fullRecapWeek(p, i)).toBeNull();   // Monday night's game isn't played: no perfect lineup yet
  });
  it("Tuesday before the rollover: Week 15 is complete", () => {
    const p = pool("2026-12-22T01:30"), i = intel(15);
    expect(finishedWeek(p, i)).toBe(15);
    expect(fullRecapWeek(p, i)).toBe(15);
    expect(recapWeek(p, i)).toBe(15);
  });
  it("Tuesday after the rollover: the pool is on Week 16 and last week is 15", () => {
    const p = pool("2026-12-22T05:00", 16), i = { lastWeek: 15, games: GAMES.map((g) => ({ ...g, week: 16 })) };
    expect(finishedWeek(p, i)).toBe(15);
    expect(fullRecapWeek(p, i)).toBe(15);
    expect(recapWeek(p, i)).toBe(15);
  });
  it("never trusts a week whose stats aren't in", () => {
    // Every game over by the clock, but the data only knows Week 14.
    expect(finishedWeek(pool("2026-12-22T01:30"), intel(14))).toBe(14);
    expect(recapWeek(pool("2026-12-21T03:00"), intel(14))).toBeNull();
  });
});

describe("seasonCohort", () => {
  it("Friday: players who haven't played, labelled through last week", () => {
    const t = { dataAt: et("2026-12-18T06:00"), postAt: et("2026-12-18T11:46") };
    const c = seasonCohort(players, pool("2026-12-18T06:00"), intel(15), t);
    expect(c.through).toBe(14);
    expect(c.players.some((p) => p.team === "SF" || p.team === "LAC")).toBe(false);
    expect(c.players).toHaveLength(14);
  });
  it("Monday: players who have played, labelled through this week", () => {
    const t = { dataAt: et("2026-12-21T06:00"), postAt: et("2026-12-21T11:46") };
    const c = seasonCohort(players, pool("2026-12-21T06:00"), intel(15), t);
    expect(c.through).toBe(15);
    expect(c.players.some((p) => p.team === "NE" || p.team === "KC")).toBe(false);
    expect(c.players).toHaveLength(14);
  });
  it("a clean week is everyone", () => {
    const t = { dataAt: et("2026-12-16T06:00"), postAt: et("2026-12-16T11:46") };
    expect(seasonCohort(players, pool("2026-12-16T06:00"), intel(14), t)).toEqual({ players, through: 14 });
  });
});
