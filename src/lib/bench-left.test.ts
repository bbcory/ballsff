import { describe, expect, it } from "vitest";
import { benchPointsLeft } from "./bench-left";

const pos = new Map([["qb1", "QB"], ["rb1", "RB"], ["rb2", "RB"], ["wr1", "WR"], ["rb3", "RB"], ["wr2", "WR"], ["irp", "WR"]]);
const accepts = (slot: string, id: string) => {
  const p = pos.get(id) ?? "";
  if (slot === "BN") return true;
  if (slot === "FLEX") return ["RB", "WR", "TE"].includes(p);
  return slot === p;
};
const flex = (slot: string) => (slot === "FLEX" ? 3 : 1);

const slots = [
  { slotId: "s1", slot: "QB", playerId: "qb1" },
  { slotId: "s2", slot: "RB", playerId: "rb1" },
  { slotId: "s3", slot: "WR", playerId: "wr1" },
  { slotId: "s4", slot: "FLEX", playerId: "rb2" },
  { slotId: "b1", slot: "BN", playerId: "rb3" },
  { slotId: "b2", slot: "BN", playerId: "wr2" },
  { slotId: "i1", slot: "IR", playerId: "irp" },
];

describe("benchPointsLeft", () => {
  it("finds points a better lineup would have scored", () => {
    const points = new Map([["qb1", 20], ["rb1", 5], ["wr1", 10], ["rb2", 3], ["rb3", 18], ["wr2", 12], ["irp", 40]]);
    const r = benchPointsLeft(slots, points, accepts, flex);
    expect(r.actual).toBe(38);
    // QB 20 + RB 18 + WR 12 + FLEX 10 (wr1) = 60; IR never counts.
    expect(r.best).toBe(60);
    expect(r.left).toBe(22);
  });

  it("is zero when the starters were already the best", () => {
    const points = new Map([["qb1", 20], ["rb1", 15], ["wr1", 10], ["rb2", 9], ["rb3", 1], ["wr2", 2]]);
    expect(benchPointsLeft(slots, points, accepts, flex).left).toBe(0);
  });
});
