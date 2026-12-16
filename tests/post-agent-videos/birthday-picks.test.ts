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
