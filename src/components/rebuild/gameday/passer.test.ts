import { describe, expect, it } from "vitest";
import type { Man } from "./football-moves";
import { type Passer, type PasserRig, PasserShow } from "./passer";

const him = { id: "q", seed: 7, H: 1.9, wt: 215, agi: 70 } as unknown as Man;
const at = { a: { x: -10, y: 15 }, b: { x: 10, y: 15 } } as Record<string, { x: number; y: number }>;
function played(says: (t: number) => Partial<Passer>, until: number) {
  const shown: [number, string, number | undefined][] = [], ways: number[] = [];
  const r = { doing: "", watch: null, toBall: null, tall: 2.9, pocket: null, show: (id: string, o: { speed?: number }) => ((r.doing = id), shown.push([+t.toFixed(3), id, o.speed]), true), quit: () => ((r.doing = ""), void shown.push([+t.toFixed(3), "quit", undefined])) } as unknown as PasserRig;
  const show = new PasserShow();
  let q: Passer = { who: "q", does: "stands", since: 0, looks: null, looksSince: 0, throws: null, fakes: null, begs: false, open: [] }, t = 0;
  for (; t < until; t += 1 / 60) (q = { ...q, throws: null, fakes: null, begs: false, ...says(t) }), show.step(r, q, t, 1 / 60, { x: 0, y: 0 }, (id) => at[id], him, 1), ways.push(r.watch ?? 9);
  return { shown, ways, r };
}
describe("the quarterback of free football", () => {
  it("turns his shoulders to the man he looks at, to either side alike and plainly, and never in one picture", () => {
    const { ways } = played((t) => ({ looks: t < 1 ? "a" : "b" }), 2);
    expect(ways[50]!).toBeLessThan(-0.8);
    expect(ways.at(-1)!).toBeGreaterThan(0.4);
    for (let i = 1; i < ways.length; i++) expect(Math.abs(ways[i]! - ways[i - 1]!)).toBeLessThan(0.13);
  });
  it("winds up once, so that his arm comes through as the ball goes", () => {
    const throws = { at: 0.7, to: "b", high: false }, { shown } = played((t) => (t < 0.25 ? {} : t < 0.7 ? { does: "winds", throws } : { does: "threw", since: 0.7, throws }), 0.9);
    const th = shown.filter(([, id]) => id.startsWith("th"));
    expect(th).toHaveLength(1);
    expect(8 / 30 / th[0]![2]!).toBeCloseTo(0.7 - th[0]![0], 2);
  });
  it("pumps once for a fake, holds his arms out while nobody is open, and lets go of both", () => {
    const fakes = { at: 0.5, to: "a" };
    expect(played((t) => (t > 0.1 && t < 0.6 ? { fakes } : {}), 1).shown.filter(([, id]) => id.startsWith("qbPump"))).toHaveLength(1);
    const { shown, r } = played((t) => ({ begs: t > 0.2 && t < 0.8 }), 1.2);
    expect(shown.map(([, id]) => id)).toEqual(["clArms", "quit"]);
    expect(r.doing).toBe("");
  });
});
