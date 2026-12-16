import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/points-replay";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("points-replay", () => {
  contract(mod);
  it("the plays add up to the final", () => {
    const d = built(mod, 1).data as { plays: Array<{ pts: number }>; final: { pts: number } };
    expect(Math.round(d.plays.reduce((s, p) => s + p.pts, 0) * 10) / 10).toBe(d.final.pts);
    expect(d.plays.length).toBeLessThanOrEqual(14);
  });
  it("needs a play log", () => {
    expect("fail" in mod.build(input(1, { extra: false }))).toBe(true);
  });
});
