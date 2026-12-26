import { describe, expect, it } from "vitest";
import { askedFeel, feelOf, LOOKS } from "./feel";

describe("the picture of a feel", () => {
  it("is A until the rules say otherwise, and A changes nothing", () => {
    expect(askedFeel()).toBeNull();
    expect([feelOf(null), feelOf({}), feelOf({ feel: "x" }), feelOf({ feel: "C" })]).toEqual(["A", "A", "A", "C"]);
    expect(LOOKS.A).toBeNull();
  });
  it("follows him closer and turns him sooner in B, more so in C, and C never looks from the side", () => {
    const { B, C } = LOOKS;
    expect(C!.follow).toBeGreaterThan(B!.follow);
    expect(C!.turn).toBeGreaterThan(B!.turn);
    expect(C!.swing).toBe(0);
  });
});
