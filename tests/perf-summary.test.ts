import { describe, expect, it } from "vitest";
import { summarizeSpeed } from "@/lib/perf-summary";

describe("summarizeSpeed", () => {
  it("groups by source and screen with median and slow-end times", () => {
    const rows = [10, 20, 30, 40, 1000].map((ms) => ({ source: "phone", screen: "matchup", path: "fresh", ms, build_ms: null }));
    const [row] = summarizeSpeed(rows);
    expect(row).toMatchObject({ source: "phone", screen: "matchup", samples: 5, p50: 30, p90: 1000, instantShare: null, buildP50: null });
  });
  it("weights sampled instant answers and reports build time", () => {
    const rows = [
      { source: "server", screen: "team week", path: "hit", ms: 40, build_ms: null, detail: { weight: 5 } },
      { source: "server", screen: "team week", path: "miss", ms: 900, build_ms: 850, detail: null },
    ];
    const [row] = summarizeSpeed(rows);
    expect(row?.samples).toBe(6);
    expect(row?.instantShare).toBeCloseTo(5 / 6);
    expect(row?.p50).toBe(40);
    expect(row?.buildP50).toBe(850);
  });
  it("lists phone timings first", () => {
    const rows = [
      { source: "server", screen: "a", path: "miss", ms: 1, build_ms: 1 },
      { source: "phone", screen: "b", path: "fresh", ms: 1, build_ms: null },
    ];
    expect(summarizeSpeed(rows).map((r) => r.source)).toEqual(["phone", "server"]);
  });
});
