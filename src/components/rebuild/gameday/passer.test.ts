import { describe, expect, it } from "vitest";
import type { Man } from "./football-moves";
import { armFor, BEGS, lotPasser, OnePasser, type OneRules, type Passer, type PasserRig, PasserShow } from "./passer";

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
describe("the one who throws in ONE ON ONE", () => {
  const one = (o: Partial<OneRules>): OneRules => ({ t: 0, gone: -1, throwAt0: 1, flicked: false, high: false, qb: { id: "q" }, wr: { id: "a" }, held: null, ball: false, ...o });
  it("has it from the start, winds up before it goes, waits with his arm back when it goes later, and is done with it afterwards", () => {
    const p = new OnePasser(), did: string[] = [], at: number[] = [];
    for (let i = 0; i < 150; i++) {
      const t = i / 60, gone = t >= 1.3 ? 1.3 : -1, r = p.says(one({ t, gone, ball: gone > 0 }), false);
      expect(!!r?.has).toBe(gone < 0);
      if (r?.passer.throws) at.push(r.passer.throws.at);
      if (did.at(-1) !== (r?.passer.does ?? "nobody")) did.push(r?.passer.does ?? "nobody");
    }
    expect(did).toEqual(["stands", "winds", "threw", "nobody"]);
    expect(new Set(at)).toEqual(new Set([1]));
  });
  it("winds up anew when one throw follows right on the other", () => {
    const p = new OnePasser(), all = new Set<object>();
    for (let i = 0; i < 90; i++) {
      const t = i / 60, first = t < 0.9, r = p.says(first ? one({ t, throwAt0: 0.5, gone: t >= 0.5 ? 0.5 : -1, ball: t >= 0.5 }) : one({ t, throwAt0: 1.2, ball: true, flicked: true }), !first && t < 1.15);
      if (r?.passer.throws) all.add(r.passer.throws);
    }
    expect(all.size).toBe(2);
  });
  it("has nothing while the last one is with somebody else or on its way back, and is as good as ready for it then", () => {
    const p = new OnePasser();
    expect(p.says(one({ t: 0.2, ball: true, held: "a" }), false)).toBeNull();
    expect(p.says(one({ t: 0.2, ball: true }), false)).toBeNull();
    const back = p.says(one({ t: 0.75, ball: true, flicked: true }), true)!;
    expect([back.has, back.passer.does]).toEqual([false, "winds"]);
    expect(p.says(one({ t: 0.98, ball: true, flicked: true }), false)!.has).toBe(true);
  });
});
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
  it("waits with his arm back while the ball is late, and it comes through once it goes", () => {
    const throws = { at: 0.5, to: "b", high: false }, us: number[] = [];
    const r = { doing: "", watch: null, toBall: null, tall: 2.9, pocket: null, show: (id: string) => ((r.doing = id), true), quit: () => ((r.doing = ""), void 0), frame: (f: number) => (us.push(f), false) } as unknown as PasserRig, show = new PasserShow();
    for (let i = 0; i < 90; i++) { const t = i / 60, went = t >= 1; show.step(r, { who: "q", does: went ? "threw" : "winds", since: went ? 1 : 0, looks: "b", looksSince: 0, throws, fakes: null, begs: false, open: [] }, t, 1 / 60, { x: 0, y: 0 }, (id) => at[id], him, 1); }
    const still = us.filter((u) => u === us[0]).length;
    expect(still).toBeGreaterThan(28);
    expect(us.at(-1)!).toBeGreaterThan(us[0]! * 2);
    expect(r.doing).toBe("");
  });
  it("pumps once for a fake, holds his arms out while nobody is open, and lets go of both", () => {
    const fakes = { at: 0.5, to: "a" };
    expect(played((t) => (t > 0.1 && t < 0.6 ? { fakes } : {}), 1).shown.filter(([, id]) => id.startsWith("qbPump"))).toHaveLength(1);
    const { shown, r } = played((t) => ({ begs: t > 0.2 && t < 0.8 }), 1.2);
    expect(shown.map(([, id]) => id)).toEqual(["clArms", "quit"]);
    expect(r.doing).toBe("");
  });
});

describe("five on five at the Lot", () => {
  const q = { id: "qb", eyes: "wr1", t: 1, best: 1, near: 9, speed: 0 };
  it("he looks at his man, and his arms go out only when nobody gets open and nobody is near him", () => {
    expect(lotPasser(q)).toMatchObject({ who: "qb", does: "stands", looks: "wr1", begs: false, throws: null });
    const late = { ...q, t: BEGS.from + 0.1 };
    expect(lotPasser(late).begs).toBe(true);
    for (const no of [{ best: 2 }, { near: 2 }, { speed: 4 }]) expect(lotPasser({ ...late, ...no }).begs).toBe(false);
  });
});
describe("the quarterback somebody plays", () => {
  const says = (o: Partial<Passer>): Passer => ({ who: "q", does: "stands", since: 0, looks: null, looksSince: 0, throws: null, fakes: null, begs: false, open: [], ...o });
  const rig = () => {
    const did: string[] = [], r = { doing: "", watch: null as number | null, toBall: null, tall: 2.9, pocket: null, spot: [0, 0], show: (id: string, o: { flip?: boolean }) => ((r.doing = id), did.push(id + (o.flip ? "/" : "")), true), quit: () => void (r.doing = ""), frame: () => false };
    return { r: r as unknown as PasserRig & { watch: number | null }, did };
  };
  it("throws hard or high, on the run to either side, and hit from in front or from the side: another arm each", () => {
    const t = (high: boolean) => ({ throws: { at: 1, to: "a", high } });
    const all = [armFor(t(false), 0, null), armFor(t(true), 0, null), armFor(t(false), 6, null), armFor(t(false), -6, null), armFor({ ...t(false), hit: { at: 0, by: "a" } }, 0, 0.2)];
    // (Without the files each stands for the nearest one there is: at least the arm on the run is another one than the arm that stands.)
    expect(all.every(Boolean)).toBe(true);
    expect(all[2]).not.toBe(all[0]);
    expect(all[2]).not.toBe(all[3]);
  });
  it("turns to where the thumb points when it points at nobody", () => {
    const { r } = rig(), show = new PasserShow();
    for (let i = 0; i < 60; i++) show.step(r, says({ aims: 0.8 }), i / 60, 1 / 60, { x: 26, y: -8 }, () => undefined, him, 1);
    const right = r.watch!;
    for (let i = 60; i < 120; i++) show.step(r, says({ aims: -0.8 }), i / 60, 1 / 60, { x: 26, y: -8 }, () => undefined, him, 1);
    expect(right - r.watch!).toBeGreaterThan(1.2);
  });
  it("slips a man once for each time it is said, with the ball in his hands, and then throws as ever", () => {
    const { r, did } = rig(), show = new PasserShow(), slips = { at: 0.2, by: "b", way: 1 as const, clean: true }, throws = { at: 1, to: "a", high: false };
    for (let i = 0; i < 80; i++) { const t = i / 60; show.step(r, says(t < 0.2 ? {} : t < 0.65 ? { slips } : { does: t < 1 ? "winds" : "threw", since: t < 1 ? 0.65 : 1, throws, slips }), t, 1 / 60, { x: 26, y: -8 }, (id) => at[id], him, 1); }
    expect(did).toHaveLength(2);
  });
  it("hit in the middle of his throw goes on with it as one who is hit, once", () => {
    const { r, did } = rig(), show = new PasserShow(), throws = { at: 0.4, to: "a", high: false }, hit = { at: 0.3, by: "b" };
    for (let i = 0; i < 50; i++) { const t = i / 60; show.step(r, says({ does: t < 0.4 ? "winds" : "threw", since: t < 0.4 ? 0 : 0.4, throws, hit: t < 0.3 ? null : hit }), t, 1 / 60, { x: 10, y: 10 }, (id) => at[id], him, 1); }
    expect(did).toHaveLength(2);
  });
});
