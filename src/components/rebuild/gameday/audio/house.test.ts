import { describe, expect, it } from "vitest";
import { HOUSE, houseNow, houseQuiet, houseSays } from "./house";

describe("the building's answer", () => {
  it("is up for the home side, quiet for the visitors, and over with the light", () => {
    houseSays("lift", 10);
    expect(houseNow(10)!.k).toBeGreaterThan(1);
    expect(houseNow(10 + HOUSE.lift.hold)).toBeNull();
    houseSays("sag", 20);
    expect(houseNow(21)!.k).toBeLessThan(1);
    houseQuiet();
    expect(houseNow(21)).toBeNull();
  });
});
