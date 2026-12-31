import { describe, expect, it } from "vitest";
import { under100 } from "./percents";

const sum = (l: number[]) => Math.round(l.reduce((a, b) => a + b, 0) * 10) / 10;

describe("parts of one whole", () => {
  it("never passes 100, at any split of up to 40 votes among four", () => {
    for (let a = 0; a <= 40; a++)
      for (let b = 0; a + b <= 40; b++)
        for (let c = 0; a + b + c <= 40; c++) {
          const n = [a, b, c, 40 - a - b - c].map((x) => (x / 40) * 100);
          expect(sum(under100(n, 0, true))).toBe(100);
          expect(sum(under100(n, 1, true))).toBe(100);
        }
  });
  it("leaves a part of the whole as it is, and trims rounded input", () => {
    expect(under100([40, 30], 0, true)).toEqual([40, 30]);
    expect(under100([51, 50], 0, true)).toEqual([50, 50]);
    expect(under100([0, 0], 0, true)).toEqual([0, 0]);
  });
  it("is as before in the old look", () => {
    expect(under100([50.5, 49.5], 0, false)).toEqual([51, 50]);
  });
});
