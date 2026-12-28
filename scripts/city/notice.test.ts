import { describe, expect, it } from "vitest";
import { Attention, SEES } from "./notice";

/** A minute beside somebody: how much of it they look, the longest look, and when the first one begins. */
function minute(own: number, far: (t: number) => number, talking = false) {
  const a = new Attention(own);
  let [looks, on, longest, first] = [0, 0, 0, -1];
  for (let t = 0; t < 60; t += 1 / 60) {
    const now = a.step(1 / 60, far(t), true, talking);
    if (now && first < 0) first = t;
    looks += now ? 1 / 60 : 0;
    on = now ? on + 1 / 60 : 0;
    longest = Math.max(longest, on);
  }
  return { looks, longest, first };
}

describe("who notices him", () => {
  it("right there: they look within a second, and not all the time", () => {
    for (let own = 0; own < 40; own++) {
      const r = minute(own, () => 6);
      expect(r.first).toBeLessThan(1);
      expect(r.looks).toBeGreaterThan(10);
      expect(r.looks).toBeLessThan(50);
      expect(r.longest).toBeLessThan(6);
    }
  });
  it("walking by, somebody looks; far off nobody does", () => {
    for (let own = 0; own < 40; own++) {
      expect(minute(own, (t) => Math.abs(t - 6) * 6 + 5).looks).toBeGreaterThan(0.4);
      expect(minute(own, () => SEES.far + 1).looks).toBe(0);
    }
  });
  it("who talks to him looks at him the whole time", () => expect(minute(3, () => 6, true).looks).toBeGreaterThan(59));
});
