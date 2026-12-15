import { describe, expect, it } from "vitest";
import { simulatePickRace as simFill } from "@/lib/pick-race";

describe("waiver-level points due at week's end count in the odds (Dec 14, 2026)", () => {
  it("a team that is ahead now but owed more waiver-level points can still lose the first pick", () => {
    const teams = [
      { id: "fb", name: "Fat Balls", wins: 0, losses: 3, ties: 0, pointsFor: 200 },
      { id: "ry", name: "ryates", wins: 0, losses: 3, ties: 0, pointsFor: 210 },
    ] as never;
    const totals = { fb: { pf: 200, maxPf: 244.1, adjustedPf: 200 }, ry: { pf: 210, maxPf: 267.7, adjustedPf: 210 } };
    const base = {
      rule: "max_pf" as const, teams, playoffTeams: 0, totals, liveGames: [], futureWeeks: [],
      mu: { fb: { pf: 90, best: 100 }, ry: { pf: 90, best: 100 } }, lotteryWeight: 1, playoffRounds: 0, seed: 7,
    };
    // Week done for fb (334.7); ry at 337.3 with nothing left to score.
    const noFill = simFill({ ...base, live: { fb: { pf: 90.6, best: 90.6, projPf: 90.6, projBest: 90.6, left: 0 }, ry: { pf: 69.6, best: 69.6, projPf: 69.6, projBest: 69.6, left: 0 } } } as never);
    expect(noFill["fb"]!.first).toBe(100);
    // fb owed 9.3, ry owed 6.4: 344.0 vs 343.7, so ry now holds it.
    const withFill = simFill({ ...base, live: { fb: { pf: 90.6, best: 90.6, projPf: 90.6, projBest: 90.6, left: 0, fill: 9.3 }, ry: { pf: 69.6, best: 69.6, projPf: 69.6, projBest: 69.6, left: 0, fill: 6.4 } } } as never);
    expect(withFill["ry"]!.first).toBe(100);
  });
});

describe("waiver-level points show in the total straight away (Dec 14, 2026)", () => {
  it("the race number and order already include the waiver level due", async () => {
    const { buildPickRace } = await import("@/lib/pick-race");
    const teams = [
      { id: "fb", name: "Fat Balls", wins: 0, losses: 3, ties: 0, pointsFor: 200 },
      { id: "ry", name: "ryates", wins: 0, losses: 3, ties: 0, pointsFor: 210 },
    ] as never;
    const r = buildPickRace({
      rule: "max_pf", teams, playoffTeams: 0, liveGames: [], lotteryWeight: 1, fixedOrder: null, fixedPlayoffIds: null, sim: null,
      totals: { fb: { pf: 200, maxPf: 244.1, adjustedPf: 200 }, ry: { pf: 210, maxPf: 267.7, adjustedPf: 210 } },
      live: { fb: { pf: 90.6, best: 90.6, left: 0, fill: 9.3 }, ry: { pf: 69.6, best: 69.6, left: 0, fill: 6.4 } },
    } as never);
    expect(r.race.map((x) => [x.teamId, x.value, x.fillDue])).toEqual([["ry", "343.7", 6.4], ["fb", "344.0", 9.3]]);
  });
});
