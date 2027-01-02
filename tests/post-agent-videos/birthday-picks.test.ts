import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/birthday-picks";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("birthday-picks", () => {
  contract(mod);
  it("needs jersey numbers", () => {
    expect("fail" in mod.build(input(1, { extra: false }))).toBe(true);
  });
  it("best really beats worst and both are on the grid", () => {
    const r = built(mod, 1);
    const d = r.data as { cells: Array<{ stat?: string }>; best: number; worst: number };
    expect(parseFloat(d.cells[d.best]!.stat!)).toBeGreaterThan(parseFloat(d.cells[d.worst]!.stat!));
  });
});

describe("every day has a real player (Dec 19, 2026)", () => {
  it("never posts a 'Waiver wire' day", async () => {
    const { makeFixture } = await import("./fixture");
    const mod = await import("../../src/lib/post-agent-videos/birthday-picks");
    for (let seed = 1; seed <= 30; seed++) {
      const f = makeFixture(seed);
      const r = mod.build({ day: "2026-12-20", seed, episode: 1, pool: f.pool, intel: f.intel, recent: new Set(), extra: f.extra });
      if ("fail" in r) continue;
      const cells = (r.data as { cells: Array<{ none?: boolean; free?: boolean; name: string }> }).cells;
      // (One day of a whole month may be a free pick.)
      expect(cells.filter((c) => c.free).length).toBeLessThanOrEqual(cells.length === 31 ? 1 : 0);
      expect(cells.some((c) => c.none || c.name === "Waiver wire")).toBe(false);
    }
  });
});
