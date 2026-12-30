import { describe, expect, it } from "vitest";
import { teamLook } from "./hoops-tools";

describe("the Cage's five", () => {
  it("wear white and navy whatever the team's color, five different heads of them", () => {
    const five = [0, 1, 2, 3, 4].map((i) => teamLook(i, "#c9772b"));
    expect(new Set(five.map((l) => l.id)).size).toBe(5);
    for (const l of five) {
      expect([l.outfit!.topA, l.outfit!.lowA]).toEqual(["#f4f4f0", "#1c2a52"]);
      expect([l.shirt, l.night.shirt, l.legs]).not.toContain("#c9772b");
    }
  });
});
