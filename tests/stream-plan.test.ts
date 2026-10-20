import { describe, expect, it } from "vitest";
import { streamPlan } from "../src/lib/stream-plan";
import type { LabPlayer } from "../src/lib/lab";
const player = (id: string, points: number[], pos = "DEF") => ({ id, pos, playoff: points.map((proj, i) => ({ week: 15 + i, proj, opp: "BUF", home: true, grade: null })) }) as LabPlayer;
describe("streamPlan", () => {
  const players = [player("a", [9, 2, 7]), player("b", [4, 10, 7]), player("k", [20, 20, 20], "K")];
  it("picks each week's best available defense without mutating input", () => {
    expect(streamPlan(players, [15, 16, 17], "DEF").map((p) => p.player?.id)).toEqual(["a", "b", "a"]);
    expect(players.map((p) => p.id)).toEqual(["a", "b", "k"]);
  });
  it("honors valid overrides and rejects rostered overrides", () => {
    expect(streamPlan(players, [15], "DEF", new Set(), { 15: "b" })[0].player?.id).toBe("b");
    expect(streamPlan(players, [15], "DEF", new Set(["b"]), { 15: "b" })[0].player?.id).toBe("a");
  });
  it("handles empty pools, byes and pickup timing", () => {
    expect(streamPlan([], [15], "K")[0].player).toBeNull();
    expect(streamPlan(players, [18], "DEF")[0].projection).toBe(0);
    expect(streamPlan(players, [15, 17], "K", new Set(), {}, 15).map((p) => p.grabWeek)).toEqual([15, 16]);
    const bye = player("bye", [99]); bye.playoff[0].opp = null;
    expect(streamPlan([bye], [15], "DEF")[0].player).toBeNull();
  });
});
