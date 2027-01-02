import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/fleece-or-fair";
import { built, contract } from "./check";
import { input } from "./fixture";

interface Side { name: string; ppg: number; value: number }
interface Trade { get: Side; give: Side; verdict: string }

describe("fleece-or-fair", () => {
  contract(mod);
  it("has three trades with six different men, and the stamp is what the values say", () => {
    for (let s = 1; s <= 20; s++) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      const t = (r.data as { trades: Trade[] }).trades;
      expect(t).toHaveLength(3);
      expect(new Set(r.facts.ids).size).toBe(6);
      for (const x of t) {
        const more = (x.get.value - x.give.value) / (x.get.value + x.give.value);
        // Never one in between: a 66 for an 87 isn't fair.
        if (x.verdict === "FAIR") expect(Math.abs(more)).toBeLessThanOrEqual(0.03);
        // The points a game say the opposite, or nothing: that's the question.
        if (x.verdict === "FLEECE") { expect(more).toBeLessThanOrEqual(-0.1); expect(x.get.ppg).toBeGreaterThanOrEqual(x.give.ppg); }
        if (x.verdict === "STEAL") { expect(more).toBeGreaterThanOrEqual(0.1); expect(x.get.ppg).toBeLessThanOrEqual(x.give.ppg); }
      }
    }
  });
  it("doesn't say the verdicts in the facts a caption would quote first", () => {
    expect(built(mod, 1).ask).toMatch(/never gives a verdict away/);
  });
});
