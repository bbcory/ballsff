import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/go-nuclear";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("go-nuclear", () => {
  contract(mod);
  it("counts down 5 to 1 with the score rising", () => {
    const d = built(mod, 1).data as { players: Array<{ rank: number; meter: number; chips: string[] }> };
    expect(d.players.map((p) => p.rank)).toEqual([5, 4, 3, 2, 1]);
    for (let i = 1; i < 5; i++) expect(d.players[i]!.meter).toBeGreaterThanOrEqual(d.players[i - 1]!.meter);
    for (const p of d.players) { expect(p.chips.length).toBeGreaterThanOrEqual(1); expect(p.chips.length).toBeLessThanOrEqual(3); }
  });
});
