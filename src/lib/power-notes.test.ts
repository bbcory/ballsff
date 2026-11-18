import { describe, expect, it } from "vitest";
import { allowedNumbers, assignAngles, checkAll, checkNote, fallbackNote, numbersIn, type NoteFacts } from "./power-notes";

const facts = (key: string, o: Partial<NoteFacts> = {}): NoteFacts => ({
  key,
  team: `Team ${key}`,
  rank: 5,
  lastRank: 3,
  record: "6-4",
  standing: 4,
  why: ["strength: 3rd-best expected score going forward (127.4/wk)", "holding it back: last 3 weeks rank 8th (111.2/wk)"],
  streak: "W2",
  lastWeek: { result: "W", scored: 131.4, allowed: 118.2, opponent: "Team Z", margin: 13.2 },
  scoring: { perWeek: 124.6, perWeekRank: 3, last3: 111.2, last3Rank: 8, weekly: [130, 101, 104.2, 131.4] },
  luck: { actualWins: 6, expectedWins: 5.4, luck: 0.6, label: "about even", allPlay: "49-41" },
  schedule: { soFarRank: 6, oppAvg: 118.1, pointsAgainst: 117.3, pointsAgainstRank: 6, oppOver: 1.2, restRank: 9, restGames: 4, next: "Team Q", nextRank: 2 },
  lineup: { projected: 126, projectedRank: 3, core: ["D'Andre Swift (RB, 16.8/wk)"], losses: [] },
  ignore: ["Kyle Monangai"],
  ...o,
});

describe("note checks", () => {
  it("flags a bench injury (the Monangai case)", () => {
    const p = checkNote("Kyle Monangai is out, so fifth comes with a missing 10.7 points per week in the backfield.", facts("t5"), {});
    expect(p.some((x) => x.includes("Monangai"))).toBe(true);
    expect(p.some((x) => x.includes("10.7"))).toBe(true);
  });
  it("passes a clean note that only uses given numbers", () => {
    const p = checkNote("Beat Team Z 131.4-118.2, but the last 3 weeks rank 8th. The lineup still projects 3rd, which is why the drop stops at five.", facts("t5"), {});
    expect(p).toEqual([]);
  });
  it("catches banned phrasing, em dashes and team-name openings", () => {
    const p = checkNote("Team t5 continues to impress — a solid squad with potential to make a statement.", facts("t5"), {});
    expect(p.join(" ")).toMatch(/continues to/);
    expect(p.join(" ")).toMatch(/em dash/);
    expect(p.join(" ")).toMatch(/opens with/);
  });
  it("reads numbers like a person would", () => {
    expect(numbersIn("4-5 record, 1,290.64 points, 3rd place")).toEqual([4, 5, 1290.64, 3]);
    expect(allowedNumbers({ x: 127.44 }).has("127.4")).toBe(true);
  });
  it("flags repeated openings across notes and missing teams", () => {
    const f = [facts("t1"), facts("t2"), facts("t3")];
    const notes = new Map([
      ["t1", "Still the team to beat after a 131.4-118.2 win, and the lineup projects 3rd."],
      ["t2", "Still the team that projects 3rd, even with the last 3 weeks ranked 8th."],
    ]);
    const probs = checkAll(notes, f, {});
    expect(probs.some((p) => p.key === "t2" && p.problem.startsWith("opens the same way"))).toBe(true);
    expect(probs.some((p) => p.key === "t3" && p.problem === "missing")).toBe(true);
  });
});

describe("angles", () => {
  it("every team gets one, no angle used more than twice, starter losses come first", () => {
    const teams = Array.from({ length: 10 }, (_, i) => facts(`t${i + 1}`, { streak: "W4", rank: i + 1, lastRank: i + 1 }));
    teams[3]!.lineup.losses = ["Puka Nacua (WR, Out): lineup loses about 6.2/wk without him"];
    assignAngles(teams);
    const kinds = teams.map((t) => String(t.angle).split(":")[0]);
    expect(kinds.every(Boolean)).toBe(true);
    for (const k of new Set(kinds.filter((x) => x !== "players"))) expect(kinds.filter((x) => x === k).length).toBeLessThanOrEqual(2);
    expect(teams[3]!.angle).toMatch(/^lineup loss/);
  });
});

describe("fallback", () => {
  it("writes something true and short from the facts", () => {
    const n = fallbackNote(facts("t5"));
    expect(n).toContain("131.4-118.2");
    expect(n.split(/\s+/).length).toBeLessThan(55);
  });
});

describe("roster angles", () => {
  it("prefers roster stories and keeps schedule talk to two notes", () => {
    const teams = Array.from({ length: 10 }, (_, i) => {
      const f = facts(`t${i + 1}`, { rank: i + 1, lastRank: i + 1 });
      f.schedule = { ...f.schedule, soFarRank: i % 2 ? 1 : 10, restRank: i % 2 ? 10 : 1, restGames: 4, next: "Team X", nextRank: 3 };
      return f;
    });
    teams[0]!.moves = ["added Jaylen Warren (RB) off waivers"];
    teams[1]!.roster = { bestRoom: "WR room ranks 1 of 10", weakestRoom: "TE room ranks 6 of 10", bench: [], benchProfile: "Safe depth" };
    assignAngles(teams);
    expect(teams[0]!.angle).toMatch(/^recent move/);
    expect(teams[1]!.angle).toMatch(/^best room/);
    const sched = teams.filter((t) => /^(schedule so far|rest of schedule|opponents vs them|next matchup)/.test(String(t.angle)));
    expect(sched.length).toBeLessThanOrEqual(2);
  });
});
