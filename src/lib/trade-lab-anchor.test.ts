import { describe, it, expect } from "vitest";
import { anchoredValue } from "./trade-lab";
describe("anchoredValue", () => {
  it("model can lift the market by at most 25%", () => expect(anchoredValue(9000, 4000, null)).toBe(5000));
  it("model can cut the market by at most 25%", () => expect(anchoredValue(100, 4000, null)).toBe(3000));
  it("scale cancels unit gaps", () => expect(anchoredValue(8000, 4000, null, 2)).toBe(4000));
  it("uncovered players blend toward consensus guard", () => expect(anchoredValue(1000, null, 3000)).toBe(1800));
});
