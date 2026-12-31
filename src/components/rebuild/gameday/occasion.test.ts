import { describe, expect, it } from "vitest";
import { careerOccasion, crowdFloor, franchiseOccasion } from "./occasion";

const a = { conf: "AFC", div: "East" }, b = { conf: "NFC", div: "East" };

describe("what kind of night it is", () => {
  it("knows a division rival, the play-offs and the title game", () => {
    expect(franchiseOccasion(3, a, a)).toBe("rivalry");
    expect(franchiseOccasion(3, a, b)).toBeUndefined();
    expect(franchiseOccasion(19, a, b)).toBe("playoff");
    expect(franchiseOccasion(22, a, b)).toBe("title");
    expect(franchiseOccasion(3)).toBeUndefined();
  });
  it("takes career's word for a big game", () => {
    expect(careerOccasion(undefined, "Rivalry night")).toBeUndefined();
    expect(careerOccasion(true, "Rivalry game: State")).toBe("rivalry");
    expect(careerOccasion(true, "The Super Bowl")).toBe("title");
    expect(careerOccasion(true)).toBe("playoff");
  });
  it("leaves an ordinary game's crowd as it was", () => {
    expect(crowdFloor(null)).toBe(0);
    expect(crowdFloor({ loud: true })).toBe(0);
    expect(crowdFloor({ occasion: "playoff" })).toBeLessThan(crowdFloor({ occasion: "playoff", loud: true }));
  });
});
