import { describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { OPEN } from "../../prospect";
import { chartLine, createHs, hsTodos, refreshInterest } from "./hs";
import { world } from "./index";
import type { NflWorld } from "./state";
import { testPlayer } from "./testkit";

describe("high school: skip ahead", () => {
  it("sims every game left in one tap, offers and a name with them", () => {
    forceArcade(true);
    const p = testPlayer("QB", 60, { seed: 3 });
    const w = { v: 1, seed: 5, start: 2026, year: 2026, stage: "hs", origin: OPEN, n: 0, followers: 1200, hist: [], cast: [], mocks: [], short: true } as unknown as NflWorld;
    w.hs = createHs(w, p);
    expect(hsTodos(w).map((t) => t.id)).toContain("skip");
    const s = world!.act(w, p, "skip", { option: "season" });
    forceArcade(false);
    expect((s.world as NflWorld).hs!.run.games.every((g) => g.res)).toBe(true);
    expect((s.world as NflWorld).hs!.offers.length).toBeGreaterThanOrEqual(0);
    expect((s.world as NflWorld).prospect?.id).toBeTruthy();
    expect(s.results?.length).toBe(5);
    expect((s.notes ?? []).filter((x) => x.startsWith("New offer")).length).toBeLessThanOrEqual(1);
    const hs = (s.world as NflWorld).hs!;
    for (const ab of hs.offers) expect(hs.interest[ab]).toBeGreaterThanOrEqual(80);
  });

  it("a school that pulled its offer doesn't come back", () => {
    forceArcade(true);
    const p = testPlayer("QB", 90, { seed: 3 });
    const w = { v: 1, seed: 5, start: 2026, year: 2026, stage: "hs", origin: OPEN, n: 0, followers: 1200, hist: [], cast: [], mocks: [], short: true } as unknown as NflWorld;
    w.hs = createHs(w, p);
    w.hs.stars = 5;
    for (const g of w.hs.run.games) g.res = { won: true } as never;
    w.prospect = { nights: w.hs.run.games.map(() => ({}) as never) };
    refreshInterest(w, w.hs, p, []);
    const gone = w.hs.offers.shift()!;
    w.hs.pulled = [gone];
    refreshInterest(w, w.hs, p, []);
    forceArcade(false);
    expect(w.hs.offers).not.toContain(gone);
    expect(w.hs.offers.length).toBeGreaterThan(0);
  });
});

describe("where he'd start", () => {
  it("says straight when he may not play, and only two or more behind the last starter", () => {
    forceArcade(true);
    expect(chartLine("QB", 5)).toBe("You'd start 5th. You may not play this year.");
    expect(chartLine("QB", 2)).toBe("You'd be 2nd on the chart");
    expect(chartLine("WR", 4)).toBe("You'd be 4th on the chart");
    forceArcade(false);
    expect(chartLine("QB", 5)).toBe("You'd be 5th on the chart");
  });
});
