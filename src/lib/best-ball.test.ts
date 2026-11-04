import { describe, expect, it } from "vitest";

import { bestBallLineup } from "./lineup-fill";

const pos: Record<string, string> = { qb1: "QB", qb2: "QB", rb1: "RB", rb2: "RB", rb3: "RB", wr1: "WR", wr2: "WR", te1: "TE" };
const accepts = (slot: string, id: string) => {
  const p = pos[id]!;
  return slot === "FLEX" ? ["RB", "WR", "TE"].includes(p) : slot === "BN" ? true : slot === p;
};
const eligible = (slot: string) => (slot === "FLEX" ? 3 : 1);

describe("best ball lineups", () => {
  it("starts the highest scorers, including the best leftover at flex", () => {
    const slots = [
      { id: "s1", slot: "QB", playerId: "qb1" },
      { id: "s2", slot: "RB", playerId: "rb1" },
      { id: "s3", slot: "WR", playerId: "wr1" },
      { id: "s4", slot: "TE", playerId: "te1" },
      { id: "s5", slot: "FLEX", playerId: "rb2" },
      { id: "b1", slot: "BN", playerId: "qb2" },
      { id: "b2", slot: "BN", playerId: "rb3" },
      { id: "b3", slot: "BN", playerId: "wr2" },
    ];
    const value = new Map([["qb1", 12], ["qb2", 25], ["rb1", 8], ["rb2", 3], ["rb3", 20], ["wr1", 15], ["wr2", 9], ["te1", 4]]);
    const out = bestBallLineup(slots, value, accepts, eligible);
    const at = (id: string) => out.find((s) => s.id === id)!.playerId;
    expect(at("s1")).toBe("qb2");
    expect(at("s2")).toBe("rb3");
    expect(at("s3")).toBe("wr1");
    expect(at("s5")).toBe("wr2"); // 9 beats the other RB's 8
    expect(out.filter((s) => s.slot === "BN").map((s) => s.playerId).sort()).toEqual(["qb1", "rb1", "rb2"]);
  });
});
