import { describe, expect, it } from "vitest";
import { standing } from "./rival-nights";

describe("the nights with his rival", () => {
  it("says how it stands from his side", () => {
    expect(standing(undefined)).toBe("");
    expect(standing({ w: 5, l: 3 })).toBe("You're 5-3 against him.");
    expect(standing({ w: 2, l: 4 })).toBe("He's 4-2 against you.");
    expect(standing({ w: 3, l: 3 })).toBe("You're 3-3 with him.");
  });
});
