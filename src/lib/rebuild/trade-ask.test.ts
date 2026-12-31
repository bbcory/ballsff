import { describe, expect, it } from "vitest";
import { cutAsk, pickWord, tradeAsk } from "./trade-ask";

describe("the question names the men", () => {
  it("one for one, and a crowd", () => {
    expect(tradeAsk(["Cook"], [pickWord(2027, 2027, 2)])).toBe("Trade Cook for a 2nd-rounder?");
    expect(tradeAsk(["Cook", "Ray", "Hall", "Ives"], ["Moss"])).toBe("Trade Cook, Ray and 2 more for Moss?");
    expect(pickWord(2028, 2027, 1)).toBe("a 2028 1st-rounder");
    expect(cutAsk(["Ray", "Hall"])).toBe("Cut Ray and Hall?");
  });
});
