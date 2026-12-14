import { describe, expect, it } from "vitest";
import { tabsToWarm, WARM_AGAIN_MS, warmBudget } from "@/lib/warm-tabs";

describe("tabs to load ahead", () => {
  const base = { path: "/", leagueId: "L1", net: { effectiveType: "4g" }, done: {}, now: 1_000_000 };
  it("warms the other bottom tabs, most-used first, never the one on screen", () => {
    expect(tabsToWarm(base)).toEqual(["/roster", "/scores", "/players", "/trades"]);
    expect(tabsToWarm({ ...base, path: "/scores/14/abc" })).toEqual(["/roster", "/", "/players", "/trades"]);
  });
  it("holds back on slow or data-saving connections", () => {
    expect(warmBudget({ saveData: true, effectiveType: "4g" })).toBe(0);
    expect(tabsToWarm({ ...base, net: { effectiveType: "2g" } })).toEqual([]);
    expect(tabsToWarm({ ...base, net: { effectiveType: "3g" } })).toEqual(["/roster", "/scores"]);
    expect(tabsToWarm({ ...base, net: null }).length).toBe(4);
  });
  it("does nothing outside fantasy or without a league", () => {
    expect(tabsToWarm({ ...base, path: "/live" })).toEqual([]);
    expect(tabsToWarm({ ...base, path: "/cards" })).toEqual([]);
    expect(tabsToWarm({ ...base, leagueId: null })).toEqual([]);
  });
  it("does not warm the same tab for the same league again too soon", () => {
    const done = { "L1|/roster": base.now - 1000, "L1|/scores": base.now - WARM_AGAIN_MS - 1 };
    expect(tabsToWarm({ ...base, done })).toEqual(["/scores", "/players", "/trades"]);
    expect(tabsToWarm({ ...base, leagueId: "L2", done })).toEqual(["/roster", "/scores", "/players", "/trades"]);
  });
});
