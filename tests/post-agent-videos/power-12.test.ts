import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/power-12";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("power-12", () => {
  contract(mod);
  it("ranks 1 to 10 in order of value", () => {
    const d = built(mod, 1).data as { rows: Array<{ rank: number; value: number }> };
    expect(d.rows.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (let i = 1; i < 10; i++) expect(d.rows[i]!.value).toBeLessThanOrEqual(d.rows[i - 1]!.value);
  });
});
