import { describe, expect, it } from "vitest";
import { mvpLine } from "./mvp-line";

const w = (id: string, s: number) => ({ id, s });

describe("the MVP card's line", () => {
  it("knows the history", () => {
    expect(mvpLine([w("a", 2027)], w("a", 2027))).toBe("Your first MVP.");
    expect(mvpLine([w("a", 2027), w("a", 2028)], w("a", 2028))).toBe("His second in a row.");
    expect(mvpLine([w("a", 2027), w("b", 2028), w("a", 2029)], w("a", 2029))).toBe("His second.");
    expect(mvpLine([w("a", 2027), w("b", 2028), w("c", 2030)], w("c", 2030))).toBe("Your third different MVP.");
  });
  it("speaks to you in career, and leaves later seasons out", () => {
    expect(mvpLine([w("me", 2030), w("me", 2031), w("me", 2032)], w("me", 2032), "MVP", true)).toBe("Three in a row.");
    expect(mvpLine([w("me", 2030), w("me", 2033)], w("me", 2033), "Finals MVP", true)).toBe("Your second Finals MVP.");
    expect(mvpLine([w("me", 2030), w("me", 2033)], w("me", 2030), "MVP", true)).toBe("Your first MVP.");
  });
});
