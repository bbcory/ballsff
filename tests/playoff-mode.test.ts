import { describe, expect, it } from "vitest";
import { buildBracketView, consolationView, nextOpponentLabel, playoffSituation, seedOrder } from "../src/lib/playoff-mode";
import type { PlayoffGameIn } from "../src/lib/season-finale";

const seeds = ["a", "b", "c", "d", "e", "f"].map((t, i) => ({ teamId: t, seed: i + 1, bracket: "championship" }));
const g = (week: number, round: string, h: string, hp: number, a: string, ap: number, final = true): PlayoffGameIn => ({ week, round, final, home: { id: h, seed: null, points: hp }, away: { id: a, seed: null, points: ap } });

describe("seed order", () => {
  it("keeps 1 and 2 apart until the final", () => {
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
    expect(seedOrder(4)).toEqual([1, 4, 2, 3]);
  });
});

describe("bracket view (6 teams, byes for 1 and 2)", () => {
  const weeks = [15, 16, 17];
  it("week 15: byes and placeholders", () => {
    const v = buildBracketView({ seeds, games: [g(15, "Quarterfinal", "d", 0, "e", 0, false), g(15, "Quarterfinal", "c", 0, "f", 0, false)], weeks, nowWeek: 15 });
    expect(v.totalRounds).toBe(3);
    const r0 = v.rounds[0]!.games;
    expect(r0.filter((x) => x.status === "bye").length).toBe(2);
    expect(r0.filter((x) => x.status === "live").length).toBe(2);
    const semis = v.rounds[1]!.games;
    expect(semis[0]!.a.teamId).toBe("a");
    expect(semis[0]!.b.placeholder).toBe("Winner of #4/#5");
    const sit = playoffSituation(v, { myTeamId: "d", nowWeek: 15, regularWeeks: 14, seeds });
    expect(sit.myStatus).toBe("alive");
    expect(sit.stakes).toContain("Semifinal");
    const bye = playoffSituation(v, { myTeamId: "a", nowWeek: 15, regularWeeks: 14, seeds });
    expect(bye.myStatus).toBe("bye");
    expect(nextOpponentLabel(v, r0[1]!)?.teamId).toBe("a");
  });
  it("week 17: eliminated and champion", () => {
    const games = [
      g(15, "Quarterfinal", "d", 100, "e", 90), g(15, "Quarterfinal", "c", 80, "f", 95),
      g(16, "Semifinal", "a", 120, "d", 110), g(16, "Semifinal", "b", 100, "f", 101),
      g(17, "Championship", "a", 130, "f", 129),
    ];
    const v = buildBracketView({ seeds, games, weeks, nowWeek: 18 });
    expect(v.champion).toBe("a");
    const s = playoffSituation(v, { myTeamId: "b", nowWeek: 18, regularWeeks: 14, seeds });
    expect(s.myStatus).toBe("eliminated");
    expect(s.eliminatedIn).toBe("Semifinal");
    expect(playoffSituation(v, { myTeamId: "a", nowWeek: 18, regularWeeks: 14, seeds }).myStatus).toBe("champion");
  });
  it("race phase before the playoffs", () => {
    const v = buildBracketView({ seeds, games: [], weeks, nowWeek: 12 });
    const s = playoffSituation(v, { myTeamId: "a", nowWeek: 12, regularWeeks: 14, seeds });
    expect(s.phase).toBe("race");
    expect(s.weeksLeftInRegular).toBe(3);
  });
});

describe("consolation", () => {
  it("pairs non-playoff teams and names the place game", () => {
    const all = [...seeds, ...["g", "h", "i", "j"].map((t, i) => ({ teamId: t, seed: 7 + i, bracket: "consolation" }))];
    const pts: Record<string, number> = { g: 100, j: 90, h: 80, i: 120 };
    const c = consolationView({ seeds: all, weeks: [15, 16], nowWeek: 17, score: (t) => pts[t] ?? null });
    expect(c?.place).toBe(7);
    expect(c?.view.rounds.at(-1)?.label).toBe("For 7th place");
    expect(c?.view.rounds[0]!.games.every((x) => x.status === "done")).toBe(true);
  });
});
