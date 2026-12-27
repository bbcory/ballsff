import { describe, expect, it } from "vitest";
import { Beat } from "./beat";

const feed = (b: Beat, n: number, ms: (i: number) => number) => {
  for (let i = 0; i < n; i++) b.drew(ms(i));
  return b;
};
describe("held at 30, or slow", () => {
  it("Low Power Mode: every gap 33 ms, one dropped now and then", () => {
    expect(feed(new Beat(), 60, (i) => (i % 20 === 7 ? 66.7 : 33.3 + ((i * 7) % 9) - 4)).held).toBe(true);
  });
  it("turned on in the middle of a smooth game", () => {
    const b = new Beat();
    for (let i = 0; i < 40; i++) b.blank(16.7);
    feed(b, 200, () => 16.7);
    expect(b.held).toBe(false);
    expect(feed(b, 45, () => 33.3).held).toBe(true);
  });
  it("a slow phone: uneven, or some other speed", () => {
    expect(feed(new Beat(), 90, (i) => (i % 2 ? 16.7 : 50)).held).toBe(false);
    expect(feed(new Beat(), 90, () => 28).held).toBe(false);
    expect(feed(new Beat(), 90, () => 45).held).toBe(false);
  });
  it("a slow phone that is even only because it misses every second beat: with nothing to draw it was fast", () => {
    const b = new Beat();
    for (let i = 0; i < 40; i++) b.blank(16.7);
    expect(feed(b, 90, () => 33.3).held).toBe(false);
  });
});
