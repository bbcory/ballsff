import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/sim-10000";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("sim-10000", () => {
  contract(mod);
  it("win percentages add to 100 and the runs are 10,000", () => {
    const d = built(mod, 1).data as { winPct: { away: number; home: number }; runs: number; dots: unknown[] };
    expect(Math.round((d.winPct.away + d.winPct.home) * 10) / 10).toBe(100);
    expect(d.runs).toBe(10000);
    expect(d.dots.length).toBeGreaterThanOrEqual(50);
    expect(d.dots.length).toBeLessThanOrEqual(600);
  });
  it("shows a typical final the more-often winner won", () => {
    for (let s = 1; s <= 12; s++) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      const d = r.data as { winPct: { away: number; home: number }; typical: { away: number; home: number } };
      if (d.winPct.home > d.winPct.away) expect(d.typical.home).toBeGreaterThan(d.typical.away);
      if (d.winPct.away > d.winPct.home) expect(d.typical.away).toBeGreaterThan(d.typical.home);
    }
  });
});
