import { describe, expect, it } from "vitest";
import { boardOn } from "./board-on";

describe("the skateboard's switch", () => {
  it("is what the constant says, and the address wins over it either way", () => {
    for (const on of [true, false]) {
      expect(boardOn("", on)).toBe(on);
      expect(boardOn("?hour=day&walk=1", on)).toBe(on);
      expect(boardOn("?board=1", on)).toBe(true);
      expect(boardOn("?hour=day&board=0", on)).toBe(false);
      // (Anything else in it is no answer.)
      expect(boardOn("?board=", on)).toBe(on);
    }
  });
});
