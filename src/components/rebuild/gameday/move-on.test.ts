import { describe, expect, it } from "vitest";
import { DANCE, moveOn } from "./prefs";

describe("how long a result stays before the next call comes by itself", () => {
  it("his own side's touchdown long enough to see them dance, with nothing to read too", () => {
    expect(moveOn(true, 0, true)).toBe(DANCE);
    expect(moveOn(true, 1, true)).toBe(DANCE);
    expect(moveOn(true, 6, true)).toBeGreaterThan(DANCE);
  });
  it("everything else as before", () => {
    expect([moveOn(true, 0), moveOn(true, 2), moveOn(false, 0), moveOn(false, 9)]).toEqual([3000, 4100, 1600, 4900]);
  });
});
