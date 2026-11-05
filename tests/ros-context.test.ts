import { describe, expect, it } from "vitest";
import { contextRate, partialGameWeeks, priorStrength, tdRegressedPoints, type ContextGame } from "../src/lib/ros-context";

const g = (week: number, points: number, targets: number, rushAttempts = 0, touchdowns = 0): ContextGame => ({
  week,
  points,
  targets,
  rushAttempts,
  opportunities: targets + rushAttempts,
  touchdowns,
});

describe("ros context", () => {
  it("drops a game the player was knocked out of early", () => {
    expect(partialGameWeeks([g(1, 3.2, 2), g(2, 26.5, 9), g(3, 24.8, 12), g(4, 20, 10)])).toEqual([1]);
  });

  it("does not drop a normal quiet game", () => {
    expect(partialGameWeeks([g(1, 9, 8), g(2, 26.5, 9), g(3, 24.8, 12)])).toEqual([]);
  });

  it("proven stars keep their baseline longer than fringe players", () => {
    expect(priorStrength("WR", 18.3)).toBeGreaterThan(priorStrength("WR", 9));
  });

  it("a heavy-usage back with no touchdowns is credited for expected scores", () => {
    expect(tdRegressedPoints("RB", g(1, 10, 6, 21, 0))).toBeGreaterThan(10);
  });

  it("an elite WR with one cut-short game stays well above a mid WR", () => {
    const chase = contextRate({ position: "WR", priorRate: 18.3, throughWeek: 6, games: [g(1, 3.2, 2), g(2, 26.5, 9), g(3, 24.8, 12)] });
    const wilson = contextRate({ position: "WR", priorRate: 13.2, throughWeek: 6, games: [g(1, 13.9, 7), g(2, 16.7, 7), g(3, 26.7, 12), g(4, 5.7, 4), g(5, 23.4, 11)] });
    expect(chase.rate - wilson.rate).toBeGreaterThan(3);
  });
});

import { advancedMultiplier as ngsMult } from "@/lib/ros-context";
describe("next gen stats signals", () => {
  it("rewards separation and YAC over expected for receivers", () => {
    const up = ngsMult("WR", { games: 5, separation: 3.8, yacOverExpected: 1.5, ngsVolume: 45 });
    const down = ngsMult("WR", { games: 5, separation: 2.0, yacOverExpected: -1.5, ngsVolume: 45 });
    expect(up.mult).toBeGreaterThan(1);
    expect(down.mult).toBeLessThan(1);
  });
  it("ignores NGS with no sample", () => {
    expect(ngsMult("RB", { games: 5, ryoePerAtt: 2, ngsVolume: 0 }).mult).toBe(1);
  });
});

import { contextAdjustedWeekly } from "@/lib/ros-context";
describe("weekly projections follow context", () => {
  it("lifts a weekly projection toward a higher context outlook", () => {
    expect(contextAdjustedWeekly(12.5, 16.2, 5)).toBeGreaterThan(12.5);
  });
  it("keeps bye/out weeks at zero", () => {
    expect(contextAdjustedWeekly(0, 18, 5)).toBe(0);
  });
  it("caps the swing evenly both ways (x1.25 up, /1.25 down)", () => {
    expect(contextAdjustedWeekly(10, 40, 10)).toBe(12.5);
    expect(contextAdjustedWeekly(10, 1, 10)).toBe(8);
  });
  it("keeps an injury or matchup cut when compared with the healthy base", () => {
    // Questionable: weekly 8.5 from a healthy base of 10; context agrees with the base.
    expect(contextAdjustedWeekly(8.5, 10, 8, 10)).toBe(8.5);
    // Context runs 20% above the base: the cut weekly number rises in proportion.
    const up = contextAdjustedWeekly(8.5, 12, 8, 10);
    expect(up).toBeGreaterThan(8.5);
    expect(up).toBeLessThan(10);
  });
});

import { playoffStrength } from "@/lib/fantasy-hq";
describe("playoff strength", () => {
  it("a weak player with an easy schedule stays below a strong one with an average schedule", () => {
    expect(playoffStrength({ total: 30, schedule: 95 })).toBeLessThan(playoffStrength({ total: 50, schedule: 50 }));
  });
});

describe("cut-short games with two injury exits", () => {
  it("drops both DJ Moore-style early exits (1 and 3 opportunities vs 8-10 normally)", async () => {
    const { partialGameWeeks } = await import("../src/lib/ros-context");
    const g = (week: number, points: number, opportunities: number) => ({ week, points, opportunities, rushAttempts: 0, targets: opportunities, touchdowns: 0 });
    expect(partialGameWeeks([g(1, 21, 8), g(2, -0.1, 1), g(3, 12.7, 10), g(4, 2.7, 3)])).toEqual([2, 4]);
  });
});
