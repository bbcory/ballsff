import { describe, expect, it } from "vitest";
import { adviseKeepers, keeperCost, keeperSlots } from "../src/lib/keepers";

describe("keepers", () => {
  it("costs", () => {
    expect(keeperCost(5, "round", 15)).toBe(5);
    expect(keeperCost(5, "round_minus_one", 15)).toBe(4);
    expect(keeperCost(1, "round_minus_one", 15)).toBe(1);
    expect(keeperCost(null, "round", 15)).toBe(15);
    expect(keeperCost(3, "free", 15)).toBeNull();
  });
  it("advises by surplus", () => {
    const rows = [
      { playerId: "a", name: "Late-round star", position: "WR", team: null, headshot: null, draftedRound: 10, valueRank: 15 },
      { playerId: "b", name: "First-rounder", position: "RB", team: null, headshot: null, draftedRound: 1, valueRank: 8 },
      { playerId: "c", name: "Waiver hit", position: "RB", team: null, headshot: null, draftedRound: null, valueRank: 40 },
      { playerId: "d", name: "Bust", position: "QB", team: null, headshot: null, draftedRound: 2, valueRank: 120 },
    ];
    const adv = adviseKeepers(rows, { rule: "round", rounds: 15, teams: 12, keeperCount: 2 });
    expect(adv[0]!.playerId).toBe("c"); // round 15 cost, round 4 value
    expect(adv.find((x) => x.playerId === "a")!.verdict).toBe("keep");
    expect(adv.find((x) => x.playerId === "c")!.verdict).toBe("keep");
    expect(adv.find((x) => x.playerId === "d")!.verdict).toBe("pass");
    expect(adv.find((x) => x.playerId === "b")!.surplus).toBe(0);
  });
  it("slots keepers into open rounds", () => {
    expect(keeperSlots([{ playerId: "a", cost: 15 }, { playerId: "b", cost: 15 }, { playerId: "c", cost: 3 }], 15)).toEqual([
      { playerId: "a", round: 15 }, { playerId: "b", round: 14 }, { playerId: "c", round: 3 },
    ]);
  });
});
