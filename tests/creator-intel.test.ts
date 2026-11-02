import { describe, expect, it } from "vitest";
import { defenseRows, metricStanding, recordedWeeks } from "../src/lib/creator-intel";
import type { LabIntel } from "../src/lib/lab-boards";
import type { GraphPoint } from "../src/lib/lab-graphs";

describe("Creator intel evidence", () => {
  it("ranks highest points allowed as easiest and independently uses last-three data", () => {
    const intel = { allowed: [{ team: "BUF", pos: "QB", season: 20, last3: 10, games: 7 }, { team: "NYJ", pos: "QB", season: 10, last3: 25, games: 7 }] } as LabIntel;
    expect(defenseRows(intel, "BUF", "season")[0]).toMatchObject({ points: 20, rank: 1 });
    expect(defenseRows(intel, "BUF", "last3")[0]).toMatchObject({ points: 10, rank: 2 });
    expect(defenseRows(intel, "BUF", "season")[1]).toMatchObject({ points: null, rank: null });
  });
  it("gives tied values equal standing and absent players no made-up percentile", () => {
    const points = [{ id: "a", x: 2 }, { id: "b", x: 2 }, { id: "c", x: 8 }] as GraphPoint[];
    expect(metricStanding(points, "a")).toMatchObject({ percentile: 25, metricRank: 2, peers: 3 });
    expect(metricStanding(points, "c")?.percentile).toBe(100);
    expect(metricStanding(points, "missing")).toBeNull();
  });
  it("last three means calendar weeks and excludes the incomplete current week", () => {
    const intel = { week: 8, lastWeek: 8, usage: { a: [{ w: 2 }, { w: 5 }, { w: 7 }, { w: 8 }] } } as unknown as LabIntel;
    expect(recordedWeeks(intel, "a", 3).map((r) => r.w)).toEqual([7, 5]);
  });
});