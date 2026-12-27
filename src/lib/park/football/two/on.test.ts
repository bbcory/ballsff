import { describe, expect, it } from "vitest";
import { TWO, twoOn } from "./on";

describe("TWO ON TWO's switch", () => {
  it("is on, and turning it off is one line", () => {
    expect(TWO.on).toBe(true);
    expect(twoOn()).toBe(true);
    TWO.on = false;
    expect(twoOn()).toBe(false);
    TWO.on = true;
  });
});
