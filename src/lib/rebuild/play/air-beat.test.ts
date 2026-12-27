import { describe, expect, it } from "vitest";
import { run } from "../../../../scripts/air/on";
import { THUMBS } from "../../../../scripts/air/goals";
import { BEAT } from "./air-practice";

describe("the beat after a play", () => {
  it("waits so long after one worth showing, and not in the calm feel", () => {
    for (const feel of ["B", "A"] as const) {
      let most = 0, since: number | null = null, seen = 0;
      run(60, 4, 0, THUMBS.good, 0.5, undefined, (s) => {
        (s as { feel?: string }).feel = feel;
        if (s.beating) (since ??= s.t), seen++, (most = Math.max(most, s.t - since));
        else since = null;
      });
      if (feel === "A") expect(seen).toBe(0);
      else expect(most).toBeGreaterThan(BEAT - 0.1), expect(most).toBeLessThan(BEAT + 0.05);
    }
  });
  it("is over at once at a press", () => {
    let ended = 0;
    run(40, 4, 0, THUMBS.good, 0.5, undefined, (s) => {
      (s as { feel?: string }).feel = "B";
      if (s.beating) {
        s.press("jump");
        expect(s.beating).toBe(false);
        ended++;
      }
    });
    expect(ended).toBeGreaterThan(0);
  });
});
