import { describe, expect, it } from "vitest";
import { rankStrength, teamStrength, type StrengthPlayer } from "./team-strength";

const weeks = [9, 10, 11, 12, 13, 14];
const slots1 = [{ slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 }, { slot: "FLEX", count: 1 }, { slot: "BN", count: 7 }];
const slotsSF = [...slots1, { slot: "SUPERFLEX", count: 1 }];
const pl = (id: string, position: string, pts: number, bye?: number, out = 0, history: number[] = []): StrengthPlayer => ({
  id, name: id, position, history,
  weekly: new Map(weeks.map((w, i) => [w, w === bye || i < out ? 0 : pts])),
});
const core = (tag: string) => [pl(`${tag}r1`, "RB", 15), pl(`${tag}r2`, "RB", 12), pl(`${tag}w1`, "WR", 15), pl(`${tag}w2`, "WR", 12), pl(`${tag}w3`, "WR", 10), pl(`${tag}t`, "TE", 8)];
const total = (s: ReturnType<typeof teamStrength>) => s.starters + s.depth * 0.125 + s.upside * 0.125;

describe("team strength", () => {
  it("lone QB4 beats QB7 + QB10 in 1-QB", () => {
    const a = teamStrength("a", [...core("a"), pl("qb4", "QB", 22, 10)], slots1, weeks);
    const b = teamStrength("b", [...core("b"), pl("qb7", "QB", 19, 11), pl("qb10", "QB", 17, 12)], slots1, weeks);
    expect(total(a)).toBeGreaterThan(total(b));
  });
  it("two elite QBs edge one", () => {
    const one = teamStrength("a", [...core("a"), pl("q1", "QB", 25, 10)], slots1, weeks);
    const two = teamStrength("b", [...core("b"), pl("q1", "QB", 25, 10), pl("q2", "QB", 24, 12)], slots1, weeks);
    expect(total(two)).toBeGreaterThan(total(one));
  });
  it("superflex counts QB2 as a starter", () => {
    const s = teamStrength("a", [...core("a"), pl("q1", "QB", 25), pl("q2", "QB", 20)], slotsSF, weeks);
    expect(s.byGroup["QB"]).toBeCloseTo(45, 0);
  });
  it("an out-for-season starter lowers the team", () => {
    const healthy = teamStrength("a", [...core("a"), pl("q", "QB", 20)], slots1, weeks);
    const hurt = teamStrength("b", [...core("b").slice(1), pl("br1", "RB", 15, undefined, 6), pl("q", "QB", 20)], slots1, weeks);
    expect(hurt.starters).toBeLessThan(healthy.starters);
  });
  it("stacked byes lower the team", () => {
    const spread = teamStrength("a", [pl("q", "QB", 20, 9), pl("r1", "RB", 15, 10), pl("r2", "RB", 12, 11), pl("w1", "WR", 15, 12), pl("w2", "WR", 12, 13), pl("t", "TE", 8, 14), pl("w3", "WR", 10, 9)], slots1, weeks);
    const stacked = teamStrength("b", [pl("q", "QB", 20, 10), pl("r1", "RB", 15, 10), pl("r2", "RB", 12, 10), pl("w1", "WR", 15, 10), pl("w2", "WR", 12, 10), pl("t", "TE", 8, 10), pl("w3", "WR", 10, 10)], slots1, weeks);
    expect(stacked.starters).toBeLessThan(spread.starters);
    expect(stacked.byeCrunch).toContain(10);
  });
  it("high-upside RB/WR bench beats a backup-QB bench of equal projection", () => {
    const boom = [4, 25, 3, 28, 6, 22];
    const up = teamStrength("a", [...core("a"), pl("q", "QB", 20), pl("x1", "WR", 9, undefined, 0, boom), pl("x2", "RB", 9, undefined, 0, boom)], slots1, weeks);
    const qbs = teamStrength("b", [...core("b"), pl("q", "QB", 20), pl("y1", "QB", 9, undefined, 0, boom), pl("y2", "QB", 9, undefined, 0, boom)], slots1, weeks);
    expect(up.upside).toBeGreaterThan(qbs.upside);
    const ranked = rankStrength([up, qbs]);
    expect(ranked[0]!.team_id).toBe("a");
  });
});
