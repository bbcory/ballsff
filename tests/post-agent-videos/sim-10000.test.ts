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
});
