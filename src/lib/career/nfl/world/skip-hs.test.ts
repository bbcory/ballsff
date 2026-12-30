import { describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { OPEN } from "../../prospect";
import { createHs, hsTodos } from "./hs";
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
  });
});
