import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/would-you-rather";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("would-you-rather", () => {
  contract(mod);
  it("never mixes redraft and dynasty words", () => {
    for (const s of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      const d = r.data as { format: string; rounds: Array<{ tag: string; value_label: string; a: { text: string; sub: string }; b: { text: string; sub: string } }> };
      const text = JSON.stringify(d.rounds).toLowerCase();
      if (d.format === "dynasty") expect(text).not.toMatch(/rest of season|redraft/);
      else expect(text).not.toMatch(/dynasty|rookie pick|\d{4} (1st|2nd|3rd)/);
    }
  });
  it("redraft only without dynasty values", () => {
    const r = mod.build(input(2, { extra: false }));
    if (!("fail" in r)) expect((r.data as { format: string }).format).toBe("redraft");
  });
});
