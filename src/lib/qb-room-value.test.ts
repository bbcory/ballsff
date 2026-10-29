import { describe, expect, it } from "vitest";
import { replacementLevels, scoreTeamRooms, type ValuedPlayer } from "./player-value";

const slots = [
  { slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 },
  { slot: "TE", count: 1 }, { slot: "FLEX", count: 1 }, { slot: "BN", count: 7 },
] as never;
// QB1..QB32 descending ROS points; plenty of RB/WR/TE
const qbs = Array.from({ length: 32 }, (_, i) => 380 - i * 8);
const pool = { QB: qbs, RB: Array.from({ length: 80 }, (_, i) => 300 - i * 3), WR: Array.from({ length: 90 }, (_, i) => 300 - i * 2.5), TE: Array.from({ length: 30 }, (_, i) => 200 - i * 5) };
const levels = replacementLevels(pool, slots, 10);
const qb = (rank: number): ValuedPlayer => ({ id: `qb${rank}`, name: `QB${rank}`, position: "QB", ros: qbs[rank - 1]!, vor: Math.max(0, qbs[rank - 1]! - levels["QB"]!), boardRank: rank });
const room = (...ranks: number[]) => scoreTeamRooms(ranks.map(qb), slots)["QB"]!.raw;

describe("1-QB room value", () => {
  it("QB baseline sits near the last starter, not deep on the bench", () => {
    expect(levels["QB"]).toBeGreaterThanOrEqual(qbs[13]!);
  });
  it("lone QB4 beats QB7 + QB10", () => {
    expect(room(4)).toBeGreaterThan(room(7, 10));
  });
  it("two elite QBs still edge one", () => {
    expect(room(1, 2)).toBeGreaterThan(room(1));
  });
});
