import { describe, expect, it } from "vitest";

import { addFresh, compareSample, corePlayCount, emptyFreshTest, freshVerdict, recordSample, summaryPlayCount } from "./espn-fresh";

describe("addFresh", () => {
  it("adds a never-repeated _ parameter and keeps the rest of the URL", () => {
    const a = addFresh("https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=1&lang=en", 1000, 0.1);
    const b = addFresh("https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=1&lang=en", 1001, 0.1);
    const u = new URL(a);
    expect(u.searchParams.get("event")).toBe("1");
    expect(u.searchParams.get("lang")).toBe("en");
    expect(u.searchParams.get("_")).toBeTruthy();
    expect(a === b).toBe(false);
  });

  it("replaces an existing _ rather than stacking", () => {
    const u = new URL(addFresh("https://x.espn.com/a?_=old", 5, 0.5));
    expect(u.searchParams.getAll("_")).toHaveLength(1);
  });
});

describe("compareSample", () => {
  it("scores each side-by-side read", () => {
    expect(compareSample(10, 12)).toEqual({ kind: "fresher", extra: 2 });
    expect(compareSample(10, 10)).toEqual({ kind: "same", extra: 0 });
    expect(compareSample(10, 9)).toEqual({ kind: "staler", extra: 0 });
    expect(compareSample(10, null)).toEqual({ kind: "failed", extra: 0 });
    expect(compareSample(null, 12)).toBeNull();
  });
});

describe("recordSample / freshVerdict", () => {
  const fill = (fresher: number, same: number, staler = 0, failed = 0) => {
    let t = emptyFreshTest("2026-11-09T00:00:00Z");
    for (let i = 0; i < fresher; i++) t = recordSample(t, "summary", { kind: "fresher", extra: 2 }, "x");
    for (let i = 0; i < same; i++) t = recordSample(t, "summary", { kind: "same", extra: 0 }, "x");
    for (let i = 0; i < staler; i++) t = recordSample(t, "summary", { kind: "staler", extra: 0 }, "x");
    for (let i = 0; i < failed; i++) t = recordSample(t, "summary", { kind: "failed", extra: 0 }, "x");
    return t;
  };

  it("tallies per endpoint", () => {
    const t = fill(3, 2);
    expect(t.summary).toMatchObject({ samples: 5, fresher: 3, same: 2, extraPlays: 6 });
    expect(t.core.samples).toBe(0);
    expect(t.last).toBe("x");
  });

  it("waits for 40 samples", () => {
    expect(freshVerdict(fill(10, 20).summary)).toBe("too-early");
  });

  it("recommends turning on when the fresh copy is ahead in 1 of 10+", () => {
    expect(freshVerdict(fill(6, 34).summary)).toBe("turn-on");
  });

  it("says no gain when it rarely helps or is behind as often", () => {
    expect(freshVerdict(fill(2, 38).summary)).toBe("no-gain");
    expect(freshVerdict(fill(5, 30, 5).summary)).toBe("no-gain");
  });

  it("flags ESPN refusing the parameter", () => {
    expect(freshVerdict(fill(10, 28, 0, 2).summary)).toBe("refused");
  });
});

describe("play counts", () => {
  it("counts plays the way the play sync reads them", () => {
    expect(summaryPlayCount({ plays: [1, 2, 3] })).toBe(3);
    expect(summaryPlayCount({ drives: { previous: [{ plays: [1, 2] }, { plays: [3] }], current: { plays: [4] } } })).toBe(4);
    expect(corePlayCount({ count: 120, items: [1] })).toBe(120);
    expect(corePlayCount({ items: [1, 2] })).toBe(2);
  });
});
