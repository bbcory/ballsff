import { describe, expect, it } from "vitest";
import { bestLineup, careerStats, computeFantasyStats, starterSlots, type StatsInput, type StatsPlayer } from "@/lib/fantasy-stats";

const SLOTS = [{ slot: "QB", count: 1 }, { slot: "RB", count: 1 }, { slot: "WR", count: 1 }, { slot: "FLEX", count: 1 }, { slot: "BN", count: 3 }, { slot: "IR", count: 1 }];
const P = (id: string, position: string, pts: Record<number, number>, proj: Record<number, number> = {}): StatsPlayer => ({ id, name: id.toUpperCase(), position, headshot: null, pts, proj });

function league(): StatsInput {
  const players = new Map<string, StatsPlayer>([
    // Team A
    P("aqb", "QB", { 1: 20, 2: 18 }, { 1: 19, 2: 19 }),
    P("arb", "RB", { 1: 12, 2: 4 }, { 1: 13, 2: 12 }),
    P("awr", "WR", { 1: 9, 2: 30 }, { 1: 11, 2: 10 }),
    P("aflex", "WR", { 1: 6, 2: 8 }, { 1: 9, 2: 9 }),
    P("abench", "RB", { 1: 22, 2: 3 }, { 1: 7, 2: 8 }), // week 1: belonged in the lineup
    P("abench2", "WR", { 1: 2, 2: 14 }, { 1: 10, 2: 6 }), // week 1: projections wanted him over aflex
    // Team B
    P("bqb", "QB", { 1: 15, 2: 25 }, { 1: 18, 2: 18 }),
    P("brb", "RB", { 1: 10, 2: 10 }, { 1: 10, 2: 10 }),
    P("bwr", "WR", { 1: 10, 2: 10 }, { 1: 10, 2: 10 }),
    P("bflex", "RB", { 1: 10, 2: 10 }, { 1: 10, 2: 10 }),
    P("bbench", "WR", { 1: 1, 2: 1 }, { 1: 5, 2: 5 }),
    // Team C (no lineup on record)
  ].map((p) => [p.id, p]));
  const lineups: Record<string, { starters: string[]; bench: string[] }> = {
    "A:1": { starters: ["aqb", "arb", "awr", "aflex"], bench: ["abench", "abench2"] },
    "A:2": { starters: ["aqb", "arb", "awr", "abench2"], bench: ["abench", "aflex"] },
    "B:1": { starters: ["bqb", "brb", "bwr", "bflex"], bench: ["bbench"] },
    "B:2": { starters: ["bqb", "brb", "bwr", "bflex"], bench: ["bbench"] },
  };
  const scores: Record<string, { actual: number; projected: number }> = {
    "A:1": { actual: 47, projected: 52 }, "A:2": { actual: 66, projected: 47 },
    "B:1": { actual: 45, projected: 48 }, "B:2": { actual: 55, projected: 48 },
    "C:1": { actual: 60, projected: 50 }, "C:2": { actual: 40, projected: 50 },
  };
  return {
    teams: [{ id: "A", name: "Alpha" }, { id: "B", name: "Bravo" }, { id: "C", name: "Charlie" }],
    weeks: [1, 2], lineupWeeks: [1, 2],
    games: [{ week: 1, home: "A", away: "C" }, { week: 2, home: "A", away: "B" }],
    score: (t, w) => scores[`${t}:${w}`] ?? null,
    lineup: (t, w) => lineups[`${t}:${w}`] ?? null,
    players, slots: SLOTS,
  };
}

describe("best lineup", () => {
  it("fills the pickiest spots first and leaves bench, IR and taxi out", () => {
    expect(starterSlots([...SLOTS, { slot: "TAXI", count: 2 }, { slot: "SUPERFLEX", count: 1 }])).toEqual(["QB", "RB", "WR", "FLEX", "SUPERFLEX"]);
  });
  it("a tie goes to the player who was started", () => {
    const pool = [{ id: "x", position: "RB", value: 10 }, { id: "y", position: "RB", value: 10 }];
    expect(bestLineup(pool, ["RB"], new Set(["y"])).ids).toEqual(["y"]);
    expect(bestLineup(pool, ["RB"], new Set(["x"])).ids).toEqual(["x"]);
  });
  it("uses a flex for the best leftover", () => {
    const pool = [{ id: "r1", position: "RB", value: 20 }, { id: "r2", position: "RB", value: 15 }, { id: "w1", position: "WR", value: 5 }, { id: "q", position: "QB", value: 30 }];
    expect(bestLineup(pool, ["RB", "WR", "FLEX"]).total).toBe(40);
  });
});

describe("fantasy stats", () => {
  const out = computeFantasyStats(league());
  const A = out.teams.find((t) => t.teamId === "A")!;
  const B = out.teams.find((t) => t.teamId === "B")!;
  const C = out.teams.find((t) => t.teamId === "C")!;

  it("start/sit accuracy counts spots that held a player from the best lineup", () => {
    // Week 1: best = aqb 20, abench 22 (RB), awr 9, arb 12 (flex) = 63; started 47. arb, aqb, awr right; aflex wrong.
    const w1 = A.weeks[0]!.lineup!;
    expect(w1.right).toBe(3);
    expect(w1.spots).toBe(4);
    expect(w1.best).toBe(63);
    expect(w1.left).toBe(16);
    // Week 2: best = aqb 18, arb 4 or abench 3 -> arb, awr 30, abench2 14 = 66: a perfect lineup.
    expect(A.weeks[1]!.lineup!.perfect).toBe(true);
    expect(A.lineup.accuracy).toBeCloseTo(7 / 8, 3);
    expect(A.lineup.left).toBe(16);
    expect(A.lineup.perfectWeeks).toBe(1);
  });
  it("finds the game a lineup cost", () => {
    // Week 1: lost 47-60, best lineup 63 would have won.
    expect(A.weeks[0]!.result).toBe("L");
    expect(A.weeks[0]!.lineup!.lineupLoss).toBe(true);
    expect(A.lineup.lineupLosses).toBe(1);
  });
  it("names the worst sit and the best gut call", () => {
    expect(A.lineup.worstSit?.id).toBe("abench");
    expect(A.lineup.worstSit?.week).toBe(1);
    expect(A.lineup.worstSit?.value).toBe(16); // 22 on the bench vs aflex's 6
    // Week 1 the projections wanted abench2 over aflex and aflex won by 4. Week 2 they wanted
    // aflex (9) over abench2 (6) and abench2 won 14 to 8: the bigger call.
    expect(A.lineup.bestCall?.id).toBe("abench2");
    expect(A.lineup.bestCall?.week).toBe(2);
    expect(A.lineup.bestCall?.value).toBe(6);
    expect(A.lineup.gut.weeks).toBeGreaterThanOrEqual(1);
    expect(A.lineup.gut.ahead).toBeGreaterThanOrEqual(1);
  });
  it("a team that matched the projections every week has no gut calls", () => {
    expect(B.lineup.gut.weeks).toBe(0);
    expect(B.lineup.accuracy).toBe(1);
  });
  it("scores, all-play and luck come from final scores, lineup or not", () => {
    expect(C.lineup.accuracy).toBeNull();
    expect(C.scoring.pf).toBe(100);
    expect(C.record).toEqual({ w: 1, l: 0, t: 0 });
    // Week 1: C 60 beat both. Week 2: C 40 lost to both.
    expect(C.luck.allPlay).toEqual({ w: 2, l: 2, t: 0 });
    expect(A.luck.allPlay).toEqual({ w: 3, l: 1, t: 0 });
    // A went 1-1 with an all-play of 3-1: 1.5 expected wins, half a win unlucky.
    expect(A.luck.expectedWins).toBe(1.5);
    expect(A.luck.luck).toBe(-0.5);
    expect(A.scoring.high).toEqual({ week: 2, points: 66 });
    expect(A.scoring.topWeeks).toBe(1);
    expect(A.scoring.beatProjection).toBe(1);
  });
  it("ranks teams and builds leaderboards without teams that have nothing to show", () => {
    expect(B.ranks.accuracy).toBe(1);
    expect(A.ranks.accuracy).toBe(2);
    expect(C.ranks.accuracy).toBeNull();
    const acc = out.leaders.find((l) => l.key === "accuracy")!;
    expect(acc.rows.map((r) => r.teamId)).toEqual(["B", "A"]);
    expect(out.leaders.find((l) => l.key === "pf")!.rows[0]!.teamId).toBe("A");
    expect(out.notes.worst?.teamId).toBe("A");
  });
  it("position groups rank starter points a week", () => {
    const wr = A.positions.find((p) => p.position === "WR")!;
    expect(wr.rank).toBe(1);
    expect(wr.of).toBe(2);
  });
  it("only trusts lineups from the weeks it is told to", () => {
    const partial = computeFantasyStats({ ...league(), lineupWeeks: [2] });
    const a = partial.teams.find((t) => t.teamId === "A")!;
    expect(a.lineup.weeks).toBe(1);
    expect(a.lineup.accuracy).toBe(1);
    expect(a.scoring.pf).toBe(113); // scores still count both weeks
  });
  it("adds leagues together for a profile", () => {
    const c = careerStats([
      { leagueId: "1", league: "One", team: "Alpha", stats: A, teams: 3 },
      { leagueId: "2", league: "Two", team: "Bravo", stats: B, teams: 3 },
    ]);
    expect(c.spots).toBe(16);
    expect(c.right).toBe(15);
    expect(c.accuracy).toBeCloseTo(15 / 16, 3);
    expect(c.record.w).toBe(A.record.w + B.record.w);
  });
});
