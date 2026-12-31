import { describe, expect, it } from "vitest";
import { Restful } from "./restful";

const count = (hz: number, calm: boolean, touched: number, held = 0) => {
  const r = new Restful(5000);
  let n = 0;
  for (let i = 0; i < hz; i++) if (!r.skip(10_000 + (i * 1000) / hz, calm, touched, held)) n++;
  return n;
};

describe("a screen at rest", () => {
  it("is drawn 30 times a second on a 60 or 120 Hz screen", () => {
    expect(count(60, true, 0)).toBe(30);
    expect(count(120, true, 0)).toBe(30);
  });
  it("is drawn every time while something goes on, under the thumb, and for a while after it", () => {
    expect(count(60, false, 0)).toBe(60);
    expect(count(60, true, 0, 1)).toBe(60);
    expect(count(60, true, 9_000)).toBe(60);
  });
});
