import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/stat-by-stat";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("stat-by-stat", () => {
  contract(mod);
  it("the verdict matches the row score", () => {
    for (const s of [1, 2, 3, 4, 5]) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      const d = r.data as { rows: Array<{ a: number; b: number }>; verdict: string };
      const a = d.rows.filter((x) => x.a > x.b).length, b = d.rows.filter((x) => x.b > x.a).length;
      if (a > b) expect(d.verdict).toBe(`PLAYER A WINS ${a}-${b}`);
      else if (b > a) expect(d.verdict).toBe(`PLAYER B WINS ${b}-${a}`);
      else expect(d.verdict).toContain("EVEN");
    }
  });
});
