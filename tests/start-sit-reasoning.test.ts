import { describe, expect, it } from "vitest";
import { explainStartSit } from "../src/lib/start-sit-reasoning";
import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel, UsageWeek } from "../src/lib/lab-boards";

const player = (id: string, week: number): LabPlayer => ({ id, name: id, pos: "WR", team: "DAL", headshot: null, injury: "", sleeperId: null, espnId: null, week, next: week, trend: 0, ppg: 12, games: 4, floor: 7, ceiling: 20, boom: 20, perWeek: 12, ros: 60, vor: 3, value: 70, opp: id === "a" ? "NYG" : "PHI", kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50 });
const usage = (tgt: number): UsageWeek[] => [5, 6, 7].map((w) => ({ w, tgt, tgtShare: 0.25, car: 0, carShare: 0, air: 0.3, ppr: 12 }));
const intel = (a: number, b: number): LabIntel => ({ season: 2026, week: 8, lastWeek: 7, usage: { a: usage(a), b: usage(b) }, allowed: [], games: [], odds: [], weather: [], rostered: {}, rosPrev: {} });

describe("Start/Sit factual evidence", () => {
  it("provides concrete workload evidence without changing league-scored selection", () => {
    const r = explainStartSit([player("a", 15), player("b", 13)], intel(9, 5));
    expect(r.pick?.id).toBe("a");
    expect(r.evidence.find((e) => e.kind === "volume")).toMatchObject({ favors: "pick", values: [9, 5] });
    expect(r.order.map((p) => p.week)).toEqual([15, 13]);
  });
  it("exposes opposing volume evidence rather than inventing support", () => {
    const r = explainStartSit([player("a", 15), player("b", 13)], intel(4, 9));
    expect(r.pick?.id).toBe("a");
    expect(r.evidence.find((e) => e.kind === "volume")).toMatchObject({ favors: "alternative", values: [4, 9] });
  });
  it("does not invent workload or matchup edges without coverage", () => {
    const r = explainStartSit([player("a", 15), player("b", 13)], null);
    expect(r.evidence.filter((e) => ["volume", "matchup", "reliability"].includes(e.kind))).toEqual([]);
    expect(r.evidence.filter((e) => e.kind === "sample").map((e) => e.values)).toEqual([[0], [0]]);
  });
  it("excludes the current week from historical evidence", () => {
    const data = intel(9, 5);
    data.usage.a?.push({ ...usage(99)[0], w: 8 } as UsageWeek);
    expect(explainStartSit([player("a", 15), player("b", 13)], data).evidence.find((e) => e.kind === "volume")?.values).toEqual([9, 5]);
  });
  it("keeps missing target samples unavailable", () => {
    const data = intel(9, 5);
    data.usage.a = usage(0).map((w) => ({ ...w, tgt: null }));
    expect(explainStartSit([player("a", 15), player("b", 13)], data).evidence.filter((e) => e.kind === "volume")).toEqual([]);
  });
});