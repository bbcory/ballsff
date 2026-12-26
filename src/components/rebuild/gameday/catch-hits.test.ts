import { describe, expect, it } from "vitest";
import { CatchHits, HIT } from "./catch-hits";

const end = (o: object = {}) => ({ timed: null, off: 0, over: false, ...o }) as Parameters<CatchHits["end"]>[0];
describe("the catch hits", () => {
  it("is there in the picture of the touch: time slow at once, for a moment, never a stop", () => {
    const h = new CatchHits();
    expect([h.rate, h.punch]).toEqual([1, 0]);
    h.end(end(), true);
    expect(h.rate).toBe(HIT.slow);
    let lost = 0;
    for (let t = 0; t < 0.5; t += 1 / 60) (lost += (1 - h.rate) / 60), h.step(1 / 60), expect(h.rate).toBeGreaterThan(0);
    expect(h.rate).toBe(1);
    expect(lost).toBeLessThan(0.1);
    for (let i = 0; i < 30; i++) h.step(1 / 60);
    expect(h.punch).toBe(0);
  });
  it("calls it what the rules called it, a dive or a catch on his feet never perfect", () => {
    const h = new CatchHits();
    expect(h.end(end(), true)).toEqual({ perfect: false, over: false });
    expect(h.end(end({ timed: "perfect" }), true)).toEqual({ perfect: true, over: false });
    expect(h.end(end({ timed: "good", over: true }), true)).toEqual({ perfect: false, over: true });
  });
  it("says what the catch was to its end, then the touchdown", () => {
    const h = new CatchHits(), said: (string | null)[] = [];
    h.end(end({ timed: "perfect", over: true }), true);
    h.touchdown();
    for (let i = 0; i < 90; i++) h.step(1 / 60), said.at(-1) !== h.word && said.push(h.word);
    expect(said).toEqual(["PERFECT MOSS", "TOUCHDOWN", null]);
  });
  it("leaves a miss alone", () => {
    const h = new CatchHits();
    expect(h.end(end({ timed: "late", off: -0.2 }), false)).toBeNull();
    expect([h.rate, h.punch]).toEqual([1, 0]);
  });
});
