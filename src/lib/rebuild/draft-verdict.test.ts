import { describe, expect, it } from "vitest";
import { pickWhy } from "./draft";
import { pickVerdict } from "./draft-verdict";

describe("a pick in one word", () => {
  it("agrees with the line under it", () => {
    expect(pickVerdict(pickWhy(20, 10, false))).toBe("Value");
    expect(pickVerdict(pickWhy(10, 30, true))).toBe("Reach");
    expect(pickVerdict(pickWhy(12, 11, false))).toBe("About right");
    expect(pickVerdict(undefined)).toBe("About right");
  });
});
