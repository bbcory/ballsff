import { describe, expect, it } from "vitest";
import { brokerReport, pickRaceReport, rankMovers, rankingsDesk, rookieScout, tradeBroker, type BrokerTeam, type RankBoard } from "../src/lib/agent-desks";

const AT = "2026-12-16T11:00:00.000Z";

describe("Rankings Desk", () => {
  const board = (key: string, ids: string[]): RankBoard => ({ key, label: key === "weekly" ? "Week 16 rankings" : "Dynasty rankings (superflex)", rows: ids.map((id, i) => ({ id, name: `Player ${id}`, pos: "WR", team: "CIN", rank: i + 1 })) });
  const ids = Array.from({ length: 30 }, (_, i) => String(i + 1));

  it("builds a post per board and takes a snapshot, with no movers in the first week", () => {
    const { report, snapshot } = rankingsDesk([board("weekly", ids), board("dyn_sf", ids)], null, 2026, 16, AT);
    expect(report.packs!.map((p) => p.title)).toEqual(["Week 16 rankings post", "Dynasty rankings (superflex) post"]);
    expect(report.packs![0]!.text).toContain("1. Player 1, WR CIN");
    expect(report.stats!.find((s) => s.label === "Big movers")!.value).toBe("From next week");
    expect(snapshot.boards["weekly"]!["3"]).toBe(3);
  });

  it("measures movers against last week's snapshot and flags an empty board", () => {
    const prev = { season: 2026, week: 15, boards: { weekly: Object.fromEntries(ids.map((id, i) => [id, i + 1])) } };
    const now = [...ids];
    now.splice(19, 1);
    now.unshift("20"); // player 20 jumps from 20 to 1
    const { report } = rankingsDesk([board("weekly", now), board("dyn_sf", [])], prev, 2026, 16, AT);
    expect(report.packs![0]!.text).toContain("1. Player 20, WR CIN (up 19)");
    expect(report.packs![0]!.text).toContain("Rising: Player 20 up 19 to 1");
    expect(report.flags!.map((f) => f.key)).toEqual(["empty:dyn_sf:16"]);
  });

  it("rankMovers ignores small moves and players outside the depth", () => {
    const rows = [{ id: "a", name: "A", pos: "RB", team: null, rank: 3 }, { id: "b", name: "B", pos: "RB", team: null, rank: 140 }];
    expect(rankMovers(rows, { a: 5, b: 20 })).toEqual({ up: [], down: [] });
  });
});

describe("Trade Broker", () => {
  const p = (id: string, pos: string, age: number, value: number) => ({ id, name: id, pos, age, value, kind: "player" as const });
  const pick = (id: string, round: number, value: number) => ({ id, name: "", pos: "", age: null, value, kind: "pick" as const, round, label: `2027 ${round === 1 ? "1st" : "2nd"}` });
  const me: BrokerTeam = { teamId: "me", name: "Chasin Flowers", window: "rebuild", open: false, players: [p("Chase", "WR", 26, 9500), p("Jefferson", "WR", 27, 7000), p("Saquon", "RB", 29, 4000), p("Rookie", "RB", 22, 2500), p("Bench", "WR", 30, 300), p("Depth", "TE", 25, 1200)], picks: [] };
  const contender: BrokerTeam = { teamId: "c1", name: "Contender", window: "contend", open: false, players: [p("Star1", "QB", 27, 9000), p("Star2", "RB", 26, 8800), p("Star3", "WR", 25, 8000), p("Young", "WR", 22, 3000), p("Kid", "RB", 21, 1500)], picks: [pick("c1-1", 1, 4200), pick("c1-2", 2, 1500)] };
  const rebuilder: BrokerTeam = { ...contender, teamId: "r1", name: "Rebuilder", window: "rebuild" };
  const orphan: BrokerTeam = { ...contender, teamId: "o1", name: "Open team", open: true };

  it("sells past-prime players to contenders, never the young cornerstone, within a fair value band", () => {
    const offers = tradeBroker(me, [me, contender, rebuilder, orphan]);
    expect(offers.length).toBeGreaterThan(0);
    for (const o of offers) {
      expect(o.partner.teamId).toBe("c1");
      expect(o.send[0]!.name).not.toBe("Chase");
      expect(o.take).toBeGreaterThanOrEqual(o.give * 0.95);
      expect(o.take).toBeLessThanOrEqual(o.give * 1.25);
      expect(o.get.some((a) => ["Star1", "Star2", "Star3"].includes(a.name))).toBe(false);
    }
    // One offer per partner.
    expect(new Set(offers.map((o) => o.partner.teamId)).size).toBe(offers.length);
  });

  it("writes each offer as a message with a link that fills in the trade", () => {
    const offers = tradeBroker(me, [me, contender]);
    const r = brokerReport(me, "L1", "Big Balls Dynasty", offers, AT);
    const pack = r.packs![0]!;
    expect(pack.text).toContain("Offer to Contender (Big Balls Dynasty)");
    expect(pack.link).toMatchObject({ to: "/trades", search: { league: "L1", tab: "build", with: "c1" } });
    expect(pack.link!.search!["send"]).toBe(offers[0]!.send[0]!.id);
  });
});

describe("Pick Race Agent", () => {
  const row = (teamId: string, pick: number, extra: Partial<import("../src/lib/agent-desks").RaceSeat> = {}) => ({ teamId, name: teamId, pick, first: null, top3: null, miss: null, move: 0, inPlayoffSpot: false, gap: "", value: "1,000", ...extra });
  it("says where my pick projects, how it moved and who is next to me", () => {
    const r = pickRaceReport(["me"], "Big Balls Dynasty", [row("a", 1), row("me", 2, { move: -2, first: 12, top3: 70, gap: "+30.5" }), row("b", 3)], "max potential points", false, AT);
    expect(r.line).toBe("Projected 1.02 in Big Balls Dynasty, down 2 this week");
    expect(r.flags![0]!.title).toBe("Your projected pick slid to 1.02");
    expect(r.packs![0]!.text).toContain("Next pick up: a at 1.01");
    expect(r.packs![0]!.text).toContain("12% for the 1.01, 70% top three");
  });
  it("is quiet when I'm not in the race", () => {
    expect(pickRaceReport(["me"], "L", [row("a", 1)], "x", false, AT).line).toBe("Not racing in L");
  });
});

describe("Rookie Scout", () => {
  it("lists risers, fallers and the last games of ranked prospects", () => {
    const r = rookieScout(2027, [{ name: "Jeremiah Smith", pos: "WR", school: "Ohio State", from: 3, to: 1, change: 2 }], [], [{ name: "Back", pos: "RB", school: "Duke", rank: 9, date: "2026-12-13", opponent: "UNC", result: "W 31-17", stats: [{ label: "YDS", value: "142" }] }], AT);
    expect(r.line).toBe("1 riser, 0 fallers on the 2027 board");
    expect(r.packs![0]!.text).toContain("Jeremiah Smith (WR, Ohio State) up 2 to #1");
    expect(r.packs![0]!.text).toContain("#9 Back (RB, Duke) W 31-17 vs UNC: 142 YDS");
  });
});

import { deskDue, etClock } from "../src/lib/agent-desks.server";

describe("desk schedule", () => {
  // Dec 16, 2026 is a Wednesday. 5 AM Eastern = 10:00 UTC.
  const at = (iso: string) => Date.parse(iso);
  it("reads the Eastern clock", () => {
    expect(etClock(at("2026-12-16T10:00:00Z"))).toEqual({ day: 3, hour: 5 });
  });
  it("runs a desk that never ran right away", () => {
    expect(deskDue("night", null, at("2026-12-16T20:00:00Z"))).toBe(true);
    expect(deskDue("week", null, at("2026-12-16T20:00:00Z"))).toBe(true);
  });
  it("runs nightly desks once a day in the early morning", () => {
    expect(deskDue("night", "2026-12-15T10:00:00Z", at("2026-12-16T10:00:00Z"))).toBe(true);
    expect(deskDue("night", "2026-12-15T10:00:00Z", at("2026-12-16T20:00:00Z"))).toBe(false); // 3 PM ET
    expect(deskDue("night", "2026-12-16T09:00:00Z", at("2026-12-16T10:00:00Z"))).toBe(false); // ran an hour ago
  });
  it("runs weekly desks once after each Tuesday 7 AM Eastern", () => {
    // Last ran Tuesday Dec 8 at 8 AM ET; it's Tuesday Dec 15 at 7:30 AM ET → due.
    expect(deskDue("week", "2026-12-08T13:00:00Z", at("2026-12-15T12:30:00Z"))).toBe(true);
    // Same Tuesday at 6:30 AM ET → not yet.
    expect(deskDue("week", "2026-12-08T13:00:00Z", at("2026-12-15T11:30:00Z"))).toBe(false);
    // Ran this Tuesday at 7:10 AM ET; it's Friday → not due.
    expect(deskDue("week", "2026-12-15T12:10:00Z", at("2026-12-18T15:00:00Z"))).toBe(false);
  });
});

import { closeCalls, depthReport, leagueRecap, playoffPlan, projectionGrade, runSheet } from "../src/lib/agent-desks";

describe("Projection Grader", () => {
  const w = (week: number, app: number, sl: number, partial = false) => ({ week, partial, rows: [{ source: "app", label: "BB Sports", mae: app, hit: 0.5, bias: 0.4, sample: 120 }, { source: "sleeper", label: "Sleeper", mae: sl, hit: 0.48, bias: -0.2, sample: 120 }] });
  it("grades the newest finished week and counts weeks won", () => {
    const r = projectionGrade([w(13, 4.9, 5.0), w(14, 5.2, 5.0), w(15, 4.8, 5.1, true)], AT);
    expect(r.line).toBe("Week 14: 5.2 points off a player, 2nd best of 2");
    expect(r.stats!.find((s) => s.label === "Weeks beat Sleeper")!.value).toBe("1 of 2");
    expect(r.flags).toEqual([]);
  });
  it("flags two weeks in a row behind Sleeper", () => {
    expect(projectionGrade([w(13, 5.3, 5.0), w(14, 5.2, 5.0)], AT).flags![0]!.title).toBe("Projections behind Sleeper two weeks running");
  });
});

describe("Depth Chart Keeper", () => {
  it("puts new starters first and flags new RB1s and QB1s", () => {
    const r = depthReport([{ team: "PIT", pos: "WR", name: "W", label: "WR3", moved: 2, line: "5 targets", fillIn: false }, { team: "PIT", pos: "RB", name: "Warren", label: "RB1", moved: 1, line: "15 carries", fillIn: true }], 32, AT);
    expect(r.line).toBe("1 new starter on 32 charts");
    expect(r.flags![0]!.title).toBe("New RB1 in PIT: Warren");
    expect(r.packs![0]!.text.split("\n")[1]).toContain("PIT RB1: Warren (up 1, filling in)");
  });
});

describe("Stream Producer", () => {
  const sp = (id: string, pos: string, proj: number) => ({ id, name: `P${id}`, pos, team: "CIN", proj, opp: "PIT", note: "" });
  it("pairs borderline players projected within 0.6 by id, closest first", () => {
    const players = [sp("a", "WR", 11.2), sp("b", "WR", 11.0), sp("c", "WR", 9.0), sp("d", "WR", 7.0)];
    const ranks = new Map([["a", 20], ["b", 21], ["c", 22], ["d", 23]]);
    expect(closeCalls(players, ranks).map(([x, y]) => [x.id, y.id])).toEqual([["a", "b"]]);
  });
  it("writes the run sheet", () => {
    const r = runSheet(16, [[sp("a", "WR", 11.2), sp("b", "WR", 11.0)]], [sp("c", "RB", 9)], [sp("d", "WR", 14)], [], AT);
    expect(r.packs![0]!.text).toContain("a) Pa or Pb?");
    expect(r.packs![0]!.text).toContain("Buy: Pd (WR, CIN vs PIT): 14.0 projected");
  });
});

describe("Recap Writer", () => {
  it("writes the week from the scores, with the top score, closest game, biggest win and low score", () => {
    const text = leagueRecap("Big Balls", 14, [{ home: "A", away: "B", homePts: 140.2, awayPts: 138.9 }, { home: "C", away: "D", homePts: 150.1, awayPts: 80.4 }], [{ name: "C", wins: 10, losses: 4, ties: 0 }])!;
    expect(text).toContain("150.1");
    expect(text).toContain("A");
    expect(text).toContain("80.4");
    expect(text).toContain("Standings: 1. C 10-4.");
    expect(leagueRecap("L", 14, [{ home: "A", away: "B", homePts: 0, awayPts: 0 }], [])).toBeNull();
  });
});

describe("Playoff Planner", () => {
  it("flags the switch being off and leagues that haven't started, only in weeks 15 to 18", () => {
    const seat = { leagueId: "L", name: "Big Balls", started: false, joined: 0, members: 10, draft: null, windowOpen: true, reminded: true };
    const r = playoffPlan(false, 16, [seat], AT);
    expect(r.flags!.map((f) => f.title)).toEqual(["Playoff Leagues are switched off", "Big Balls hasn't started its Playoff League"]);
    expect(playoffPlan(true, 12, [seat], AT).flags).toBeUndefined();
  });
});

import { injuryPosts, managerWatch, needsNudge, noteBullets, postDesk, ratingsReport, supportDesk, welcomeReport } from "../src/lib/agent-desks";

describe("third batch desks", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  it("Manager Watch flags managers with no lineup or move in 14 days, with a check-in", () => {
    const r = managerWatch([
      { league: "Dyn", leagueId: "L", team: "T1", manager: "Gage F", userId: "u1", lastLineup: "2026-11-20T00:00:00Z", lastMove: null, lastSeen: "2026-12-10T00:00:00Z" },
      { league: "Dyn", leagueId: "L", team: "T2", manager: "Riley", userId: "u2", lastLineup: "2026-12-14T00:00:00Z", lastMove: null, lastSeen: null },
    ], now);
    expect(r.flags!.map((f) => f.title)).toEqual(["Gage F (T1) has gone quiet"]);
    expect(r.packs![0]!.text).toContain("Hey Gage, just checking in on T1");
    expect(r.packs![0]!.text).not.toMatch(/take ?over|replace/i);
  });
  it("Post Desk lists today's posts waiting for approval", () => {
    const r = postDesk({ skipped: 400, waiting: [{ platform: "x", at: "2026-12-16T17:00:00Z", title: "Waiver adds" }], approved: 1, failed: 0 }, "2026-12-16T12:00:00Z");
    expect(r.line).toBe("1 post waiting for approval today");
    expect(r.stats!.find((s) => s.label === "Cleared")!.value).toBe("400");
    expect(r.packs![0]!.text).toContain("12:00 PM X: Waiver adds");
  });
  it("Welcome Agent nudges once, only a day in with no league", () => {
    const m = { userId: "u", name: "New", joinedAt: "2026-12-14T00:00:00Z", leagues: 0, packs: 1, nudged: false };
    expect(needsNudge(m, now)).toBe(true);
    expect(needsNudge({ ...m, nudged: true }, now)).toBe(false);
    expect(needsNudge({ ...m, joinedAt: "2026-12-16T06:00:00Z" }, now)).toBe(false);
    expect(welcomeReport([m], 1, now).line).toBe("1 new member this week, 1 active, 1 nudged today");
  });
  it("Ratings Asker reports the App Store count against the goal and flags new ratings", () => {
    const r = ratingsReport({ count: 4, avg: 5 }, 2, 3, "2026-12-16T12:00:00Z");
    expect(r.line).toBe("4 App Store ratings (5.0 average), 2 new; goal 25");
    expect(r.flags![0]!.title).toBe("2 new App Store ratings");
  });
  it("What's New lines skip anything a published note already has", () => {
    expect(noteBullets(["A | /a", "B", "C"], [["A | /x"], ["c"]])).toEqual(["B"]);
  });
  it("Support Desk drafts a reply per open request, oldest first", () => {
    const r = supportDesk([{ id: "1", kind: "locked_out", message: "can't sign in", contact: "a@b.c", username: "joe", at: "2026-11-14T00:00:00Z" }], 2, now);
    expect(r.line).toBe("1 open request, oldest 32 days");
    expect(r.packs![0]!.text).toContain("Forgot password");
  });
  it("Injury Desk writes posts only for players 50%+ rostered", () => {
    const r = injuryPosts([{ name: "Kenneth Walker", pos: "RB", team: "SEA", status: "Out", headline: "", rostered: 95, next: "Zach Charbonnet" }, { name: "Deep", pos: "WR", team: "NYJ", status: "Out", headline: "", rostered: 10, next: null }], "2026-12-16T12:00:00Z");
    expect(r.packs!.map((p) => p.title)).toEqual(["Kenneth Walker Out"]);
    expect(r.packs![0]!.text).toContain("Next man up: Zach Charbonnet");
  });
});

describe("kickoff warm-up on the NFL's off days (Dec 21, 2026)", () => {
  const at = (iso: string) => Date.parse(iso);
  const old = "2026-11-01T00:00:00Z";
  it("runs before the Christmas, Saturday and Thanksgiving daytime games, not on an ordinary Friday", () => {
    expect(deskDue("gameday", old, at("2026-12-25T16:30:00Z"))).toBe(true); // Christmas 11:30 AM ET
    expect(deskDue("gameday", old, at("2026-12-26T16:30:00Z"))).toBe(true); // Saturday Dec 26 11:30 AM ET
    expect(deskDue("gameday", old, at("2026-11-26T16:30:00Z"))).toBe(true); // Thanksgiving 11:30 AM ET
    expect(deskDue("gameday", old, at("2026-12-04T16:30:00Z"))).toBe(false); // an ordinary Friday
    expect(deskDue("gameday", old, at("2026-12-20T16:30:00Z"))).toBe(true); // Sunday as before
  });
});
