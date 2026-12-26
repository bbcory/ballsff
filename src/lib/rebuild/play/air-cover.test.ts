import { describe, expect, it } from "vitest";
import { coverRun } from "../../../../scripts/air/cover-on";
import { makeRng } from "../../games/rng";
import { L, play } from "../../../../scripts/air/feel";
import { AirPractice, PICKS, practiceLos } from "./air-practice";

describe("he covers, ball after ball", () => {
  it("the world goes on: nobody is put somewhere else, and he turns round with the field", () => {
    const at = new Map<string, [number, number]>(), ways = new Set<number>();
    let most = 0;
    const o = coverRun(20, 3, "good", 0.5, (s) => {
      ways.add(s.way);
      for (const e of s.ents) {
        const p = at.get(e.id);
        if (p) most = Math.max(most, Math.hypot(e.x - p[0], e.y - p[1]));
        at.set(e.id, [e.x, e.y]);
      }
    });
    expect(o.k).toBe(20);
    expect(ways.size).toBe(2);
    expect(most).toBeLessThan(0.33);
  });
  it("the receiver jogs until he has been picked up, and doesn't wait for ever", () => {
    let was = false, starts = 0, ready = 0;
    coverRun(16, 5, "good", 0.5, (s, k) => {
      const go = (s as unknown as { routeAt: number | null }).routeAt !== null;
      if (go && !was && k > 0) starts++, (ready += (s.me.y - s.wr.y) * s.way > PICKS.from - 0.5 ? 1 : 0);
      was = go;
    });
    expect(starts).toBeGreaterThan(12);
    expect(ready / starts).toBeGreaterThan(0.8);
  });
  it("a good thumb stops clearly more than a beginner, about 45 of 100, and picks stay rare", () => {
    const stops = (who: "good" | "first") => {
      let n = 0, stop = 0, pick = 0;
      for (const seed of [1, 2]) {
        const o = coverRun(60, seed, who, 0.4);
        (n += o.k), (stop += o.k - (o.got["caught"] ?? 0) - (o.got["saved"] ?? 0)), (pick += o.got["picked"] ?? 0);
      }
      return [(100 * stop) / n, (100 * pick) / n] as const;
    };
    const [good, first] = [stops("good"), stops("first")];
    expect(good[0]).toBeGreaterThan(35);
    expect(good[0]).toBeLessThan(55);
    expect(first[0]).toBeLessThan(good[0] - 8);
    expect(good[1]).toBeLessThan(10);
  });
  it("a ball to the side or over him is no gift: left alone, the receiver gets there and has it", () => {
    for (const kind of ["wide", "over"] as const) {
      let caught = 0;
      for (let n = 1; n <= 20; n++) {
        const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: practiceLos(), rng: makeRng(n) }, "corner", kind, 1, 0.5, undefined, true);
        s.snap();
        for (let i = 0; i < 1500 && !s.end; i++) s.run(0, 0), s.step();
        if (s.end?.kind === "caught") caught++;
      }
      expect(caught, kind).toBeGreaterThan(17);
    }
  });
});
