import { describe, expect, it } from "vitest";
import { playoffDefenseBoard, streamPlan } from "../src/lib/stream-plan";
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

describe("shared playoff defense board", () => {
  it("ranks by schedule ease before points and uses weeks 15–17 only", () => {
    const easy = { ...player("easy", [5, 6, 7]), schedule: 90, playoffTotal: 18 };
    const hard = { ...player("hard", [12, 12, 12]), schedule: 20, playoffTotal: 36 };
    const outside = { ...player("outside", [99]), schedule: 100, playoffTotal: 99, playoff: [{ ...easy.playoff[0], week: 18 }] };
    const rows = playoffDefenseBoard([hard, outside, easy, player("k", [50], "K")]);
    expect(rows.map((p) => p.id)).toEqual(["easy", "hard"]);
    expect(rows[0]?.playoff.map((c) => c.week)).toEqual([15, 16, 17]);
    expect(rows[0]?.playoff).toBe(easy.playoff);
    expect(streamPlan(rows, [15, 16, 17], "DEF", new Set(["hard"])).map((r) => r.projection)).toEqual([5, 6, 7]);
  });
  it("breaks equal schedules by playoff points then stable athlete ID without mutating input", () => {
    const a = { ...player("a", [8, 8, 8]), schedule: 80, playoffTotal: 24 };
    const b = { ...player("b", [8, 8, 8]), schedule: 80, playoffTotal: 24 };
    const low = { ...player("low", [7, 7, 7]), schedule: 80, playoffTotal: 21 };
    const input = [low, b, a];
    expect(playoffDefenseBoard(input).map((p) => p.id)).toEqual(["a", "b", "low"]);
    expect(input.map((p) => p.id)).toEqual(["low", "b", "a"]);
  });
});
