import { describe, expect, it } from "vitest";
import { ALL, dayOf, five, HAND, tear, TORN, waits } from "./pack-day";

describe("City, Pack Day", () => {
  it("shows five different men of the Park's forty, the same five all day, others tomorrow and in the next pack", () => {
    expect(ALL.length).toBe(40);
    for (let d = 20000; d < 20060; d++) for (let a = 0; a < 4; a++) expect(new Set(five(d, a).map((c) => c.id)).size).toBe(HAND);
    expect(five(5)).toEqual(five(5));
    expect(five(5)).not.toEqual(five(6));
    expect(five(5, 1)).not.toEqual(five(5));
  });
  it("tears as far as the finger has been and never closes; the last card waits", () => {
    expect([tear(0, 0.4), tear(0.4, 0.2), tear(0.4, 2), tear(0, -1)]).toEqual([0.4, 0.4, 1, 0]);
    expect(TORN).toBeLessThan(1);
    expect([waits(0), waits(HAND - 1)]).toEqual([0, 520]);
  });
  it("starts its day at midnight on the phone", () => {
    expect(dayOf(new Date(2026, 11, 26, 23, 59))).toBe(dayOf(new Date(2026, 11, 26, 0, 1)));
    expect(dayOf(new Date(2026, 11, 27, 0, 1))).toBe(dayOf(new Date(2026, 11, 26, 12)) + 1);
  });
});
