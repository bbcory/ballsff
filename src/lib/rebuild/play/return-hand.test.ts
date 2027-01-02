import { describe, expect, it } from "vitest";
import { RETURN_HAND, ReturnRun, runBack, type ReturnAsk, type ThumbKind } from "./return-hand";

const ask = (kind: "ko" | "punt", seed: number): ReturnAsk => ({ kind, seed, toGoal: kind === "ko" ? 97 : 72, spd: 91, agi: 88 });
const mean = (kind: "ko" | "punt", thumb: ThumbKind, n = 1500) => { const r = Array.from({ length: n }, (_, i) => runBack(ask(kind, i + 1), thumb)); return { y: r.reduce((s, x) => s + x.yards, 0) / n, td: r.filter((x) => x.td).length / n }; };
describe("a kick run back by hand, the rule", { timeout: 120_000 }, () => {
  it("is on", () => expect(RETURN_HAND.on).toBe(true));
  it("the same seed and the same thumb: the same run", () => {
    for (let s = 1; s < 30; s++) expect(runBack(ask("ko", s), "good")).toEqual(runBack(ask("ko", s), "good"));
  });
  it("always ends, nobody leaves the field, and standing still gets him caught", () => {
    for (let s = 1; s < 60; s++) for (const kind of ["ko", "punt"] as const) {
      const run = new ReturnRun(ask(kind, s));
      for (let i = 0; i < 1200 && !run.over; i++) {
        run.step({ x: 0, y: 0 });
        for (const m of [run.man, ...run.cover]) expect(m.x >= 0.3 && m.x <= 39.7).toBe(true);
      }
      expect(run.over).not.toBeNull();
      expect(run.over!.td).toBe(false);
    }
  });
  it("a better thumb gets farther, an ordinary one about as far as the league, and all the way stays rare", () => {
    for (const [kind, lo, hi, most] of [["ko", 20, 25, 0.02], ["punt", 9, 13, 0.03]] as const) {
      const [a, b, c] = [mean(kind, "ordinary"), mean(kind, "good"), mean(kind, "best")];
      expect(a.y).toBeGreaterThan(lo), expect(a.y).toBeLessThan(hi);
      expect(b.y).toBeGreaterThan(a.y), expect(c.y).toBeGreaterThan(b.y);
      expect(a.td).toBeLessThan(most);
    }
  });
});

describe("a punt all the way", { timeout: 120_000 }, () => {
  it("stays rare with the very best thumb", () => {
    let td = 0;
    for (let i = 0; i < 6000; i++) td += runBack({ kind: "punt", seed: i + 1, toGoal: 80, spd: 91, agi: 88 }, "best").td ? 1 : 0;
    expect(td / 6000).toBeLessThan(0.022);
  });
});

describe("running out of bounds", () => {
  it("ends it where he went out, with no hand on him", () => {
    let out = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const run = new ReturnRun({ kind: "ko", seed, toGoal: 97, spd: 91, agi: 88 });
      while (!run.over) run.step({ x: -1, y: 0 });
      if (run.man.x < 0.5 && !run.over.by) out++, expect(run.over.td).toBe(false);
    }
    expect(out).toBeGreaterThan(150);
  });
});
