import { describe, expect, it } from "vitest";
import { CatchHits, HIT } from "./catch-hits";

const end = (o: object = {}) => ({ timed: null, off: 0, over: false, ...o }) as Parameters<CatchHits["end"]>[0];
describe("the catch hits", () => {
  it("stands still for three pictures, five for a perfect one, none for a plain ball on his feet; the camera goes on all the while", () => {
    const stands = (o: object) => {
      const h = new CatchHits();
      expect([h.stopped, h.punch]).toEqual([false, 0]);
      h.end(end(o), true);
      let n = 0, was = 0;
      for (h.step(1 / 60); h.stopped; h.step(1 / 60)) (n++, expect(h.punch).toBeGreaterThan(was), (was = h.punch));
      for (let i = 0; i < 40; i++) h.step(1 / 60);
      expect([h.punch, h.squeeze]).toEqual([0, 0]);
      return n;
    };
    expect([stands({ timed: "good" }), stands({ over: true }), stands({ timed: "perfect" }), stands({})]).toEqual([3, 3, 5, 0]);
    expect(HIT.stop).toBeLessThan(0.06);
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
    expect([h.stopped, h.punch]).toEqual([false, 0]);
  });
});
