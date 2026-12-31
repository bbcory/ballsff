import { describe, expect, it } from "vitest";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { Tape } from "./replay";
import { lasts, LONGEST, planFor, SLOW, type Mark } from "./replay-plan";

/** A pass: `drop` seconds with the quarterback, `air` in the air to `at` yards, then a run to `to` at nine yards a second. */
const pass = (drop: number, air: number, at: number, to: number, hz = 60): Mark[] => {
  const all: Mark[] = [], run = Math.abs(to - at) / 9;
  for (let i = 0; i / hz < drop + air + run + 0.9; i++) {
    const t = i / hz;
    all.push({ at: t, phase: t < drop ? "live" : t < drop + air ? "air" : t < drop + air + run ? "run" : "done", y: t < drop ? -6 : t < drop + air ? -6 + ((at + 6) * (t - drop)) / air : Math.min(to, at + (t - drop - air) * 9) });
  }
  return all;
};
describe("what a replay shows", () => {
  it("begins a second before the throw, not at the snap", () => {
    expect(planFor(pass(3.4, 1.1, 14, 28), null).from).toBeCloseTo(2.4, 1);
  });
  it("a run begins a second before he is through", () => {
    const m = Array.from({ length: 300 }, (_, i) => ({ at: i / 60, phase: "run", y: -7 + i / 10 }));
    expect(planFor(m, null).from).toBeCloseTo(71 / 60 - 1, 1);
  });
  it("a short one is slow all through, a long one only on its long way fast, none is over eight seconds", () => {
    const short = planFor(pass(3, 0.8, 6, 8), null);
    expect(short.rate(short.from + 0.5)).toBe(SLOW);
    for (const [at, to] of [[10, 45], [12, 73], [12, 92], [50, 92], [2, 99]] as const)
      for (const hz of [30, 60]) {
        const p = planFor(pass(3, 1.2, at, to, hz), null), over = 3 + 1.2 + (to - at) / 9;
        expect(lasts(p)).toBeLessThan(LONGEST + 0.1);
        // (Even ninety yards end no faster than they were.)
        expect(p.rate(over - 1)).toBeLessThan(to - at > 90 ? 1.5 : to - at > 50 ? 1.2 : 0.9);
        for (let t = p.from; t < p.to; t += 0.1) expect(p.rate(t)).toBeLessThanOrEqual(2);
      }
    expect(planFor(pass(3, 1.2, 12, 92), null).rate(7)).toBeGreaterThan(1.4);
  });
  it("a knockout just before the hit, a sack its last moments, and an empty tape nothing", () => {
    expect(planFor(pass(3, 1, 5, 9), 4).from).toBeCloseTo(3.1);
    const sack = Array.from({ length: 240 }, (_, i) => ({ at: i / 60, phase: i < 200 ? "live" : "done", y: -6 }));
    expect(planFor(sack, null).from).toBeCloseTo(200 / 60 + 0.45 - 2.6, 1);
    expect(planFor([], null).to).toBe(0);
  });
});

it("the button comes as it always did: after more than twenty pictures of a down worth seeing", () => {
  const taped = (n: number, yards: number) => {
    const sim = { phase: "run", ents: [], ball: { x: 0, y: 0, z: 0, air: null }, result: null } as unknown as PlaySim, t = new Tape(sim);
    for (let i = 0; i < n; i++) t.record(1 / 30, []);
    (sim as { result: unknown }).result = { kind: "run", yards, td: false };
    return t.big;
  };
  expect([taped(20, 15), taped(21, 15), taped(21, 5)]).toEqual([false, true, false]);
});
