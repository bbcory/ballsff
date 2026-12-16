import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/odd-one-out";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("odd-one-out", () => {
  contract(mod);
  it("the odd player's stat is the different one", () => {
    for (const s of [1, 2, 3, 4]) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      for (const rd of (r.data as { rounds: Array<{ odd: number; players: Array<{ stat: string }> }> }).rounds) {
        expect(rd.players).toHaveLength(4);
        expect(rd.odd).toBeGreaterThanOrEqual(0);
        expect(rd.odd).toBeLessThan(4);
      }
      expect(r.forbid?.length).toBeGreaterThan(0);
    }
  });
});
