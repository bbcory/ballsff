import { describe, expect, it } from "vitest";
import { buyLabel, buyLook } from "./buy-button";

describe("the buy button", () => {
  it("says what is missing until he has the price, then what it costs him", () => {
    expect(buyLabel(120, 70)).toEqual({ say: "50 more coins", can: false });
    expect(buyLabel(120, 119)).toEqual({ say: "1 more coin", can: false });
    expect(buyLabel(120, 120)).toEqual({ say: "Buy for 120", can: true });
    expect(buyLook(false)).not.toBe(buyLook(true));
  });
});
