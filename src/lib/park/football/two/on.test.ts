import { describe, expect, it } from "vitest";
import { TWO, twoOn } from "./on";

describe("TWO ON TWO's switch", () => {
  it("is off as it ships: no door for anybody, and turning it on is one line", () => {
    expect(TWO.on).toBe(false);
    expect(twoOn()).toBe(false);
    TWO.on = true;
    expect(twoOn()).toBe(true);
    TWO.on = false;
  });
});
