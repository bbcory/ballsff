import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/stat-shock";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("stat-shock", () => {
  contract(mod);
  it("has exactly one hero bar and it is the biggest", () => {
    for (const s of [1, 2, 3, 4]) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      const bars = (r.data as { bars: Array<{ value: number; hero?: boolean }> }).bars;
      expect(bars.filter((b) => b.hero)).toHaveLength(1);
      expect(bars.find((b) => b.hero)!.value).toBe(Math.max(...bars.map((b) => b.value)));
    }
  });
  it("puts the footnote's week in the facts for every kind (Dec 16: a late-vs-early episode printed Week 14 without it)", () => {
    for (let s = 1; s <= 40; s++) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      const lw = (r.data as { footnote: string }).footnote.match(/Week (\d+)/)![1];
      expect(String(r.facts["through"]), `${r.facts["kind"]}`).toBe(lw);
    }
  });
});
