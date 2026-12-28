import { describe, expect, it } from "vitest";
import { along, flight, GOOD, HOME, judged, longOf, OFF, PLAYS, RUN } from "./catch-plays";
import { FIELD_ST } from "./football-map";

describe("the kid's chalk plays", () => {
  const from = [1, -20] as const;
  it("stay on the road and run past their spot", () => {
    for (const p of PLAYS) {
      for (let d = 0; d <= longOf(p); d += 1) expect(Math.abs(along(p, d)[0])).toBeLessThan(FIELD_ST.road);
      expect(longOf(p)).toBeGreaterThan(p.spot);
      expect(along(p, 0).slice(0, 2)).toEqual([...HOME]);
    }
  });
  it("is caught in a fair window, early before it and late after", () => {
    for (const p of PLAYS) {
      const right = OFF + p.spot / RUN - flight(from, p);
      expect(right).toBeGreaterThan(0.3);
      expect(judged(from, p, right)).toBe("caught");
      expect(judged(from, p, right - GOOD - 0.05)).toBe("early");
      expect(judged(from, p, right + GOOD + 0.05)).toBe("late");
    }
  });
});
