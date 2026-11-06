import { describe, expect, it } from "vitest";
import { trendValue, positionLeaders } from "../src/lib/trends-board";
import { LEADER_META, type LabIntel, type UsageWeek } from "../src/lib/lab-boards";
import { GRAPH_METRICS } from "../src/lib/lab-graphs";

const week = (w: number, tgt: number, extra: Partial<UsageWeek> = {}): UsageWeek => ({ w, tgt, tgtShare: 0.25, air: 0.3, car: 0, carShare: null, ppr: 15, ...extra });
const intel = {
  season: 2026, week: 10, lastWeek: 9,
  usage: { wr: [week(8, 10), week(9, 8)], rb: [week(9, 4, { car: 15 })], qb: [week(9, 0, { att: 30 })] },
  allowed: [], games: [], odds: [], weather: [], rostered: {},
  extra: {
    wr: { snap: { "8": 90, "9": 88 }, rz: {}, gl: {}, adv: { deepTgt: { "8": 3, "9": 0 }, ezTgt: { "8": 1, "9": 0 } } },
    rb: { snap: { "9": 70 }, rz: {}, gl: {}, adv: { in10: { "9": 3 } } },
    qb: { snap: { "9": 100 }, rz: {}, gl: {}, adv: { deepAtt: { "9": 6 }, scr: { "9": 2 } } },
  },
} as unknown as LabIntel;

describe("depth stats", () => {
  it("deep target rate is deep targets over targets, and a recorded 0 stays 0", () => {
    expect(trendValue(intel, "wr", 8, "deepRate")).toBe(30);
    expect(trendValue(intel, "wr", 9, "deepRate")).toBe(0);
    expect(trendValue(intel, "wr", 8, "ezTgt")).toBe(1);
  });
  it("missing play-by-play stays null", () => {
    expect(trendValue(intel, "rb", 9, "deepRate")).toBeNull();
  });
  it("high-value touches = targets + carries inside the 10", () => {
    expect(trendValue(intel, "rb", 9, "hvt")).toBe(7);
  });
  it("QB deep throw rate and scrambles", () => {
    expect(trendValue(intel, "qb", 9, "deepAttRate")).toBe(20);
    expect(trendValue(intel, "qb", 9, "scr")).toBe(2);
  });
  it("is wired into Leaders and Graphs", () => {
    expect(LEADER_META.deepRate.ratio).toBe(true);
    expect(LEADER_META.hvt.pos).toEqual(["RB"]);
    expect(GRAPH_METRICS.map((m) => m.key)).toEqual(expect.arrayContaining(["deep", "endZone", "unrealized", "hvt", "deepThrows", "scrambles"]));
  });
  it("leader boards average the weekly deep rate", () => {
    const players = [{ id: "wr", pos: "WR", injury: "" }] as never;
    const rows = positionLeaders(players, intel, "WR", "deepRate", 5, { window: 2 });
    expect(rows[0]?.value).toBe(15);
  });
});
