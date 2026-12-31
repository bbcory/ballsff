import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { goScore, newGo, goAfter } from "../../park/football/one/go";
import { factsOf } from "../../park/football/one/facts";
import { setParkField } from "../../park/field";
import { L, play } from "../../../../scripts/air/feel";
import { cover, type Who } from "../../../../scripts/air/cover-play";
import { BREAKS, coverOne, type CoverOne } from "./cover-one";

afterEach(() => setParkField(null));
const share = (o: CoverOne[], is: (s: CoverOne) => boolean) => o.filter(is).length / Math.max(1, o.length);
const stopped = (s: CoverOne) => s.end?.kind !== "caught" && s.end?.kind !== "saved";
/** Half of the goes come to at least this. */
const half = (o: CoverOne[]) => {
  const g = Array.from({ length: o.length >> 2 }, (_, i) => goScore(o.slice(i * 4, i * 4 + 4).reduce((a, s) => goAfter(a, factsOf(s)!), newGo()))).sort((a, b) => a - b);
  return g[g.length >> 1]!;
};
describe("ONE ON ONE, he covers", () => {
  it("skill decides it, clearly: a good thumb, an average one and a random one", () => {
    for (const f of ["B", "C"] as const) {
      const [good, average, random] = (["good", "average", "random"] as Who[]).map((w) => [0.2, 0.5].flatMap((l) => cover(f, l, w, 120)));
      expect(share(good!, stopped), f).toBeGreaterThan(0.42);
      expect(share(good!, stopped), f).toBeGreaterThan(share(average!, stopped) + 0.15);
      expect(share(average!, stopped), f).toBeGreaterThan(share(random!, stopped) + 0.1);
      expect(share(random!, stopped), f).toBeLessThan(0.1);
      expect(half(good!), f).toBeGreaterThanOrEqual(half(average!) + 2);
      expect(half(average!), f).toBeGreaterThan(half(random!));
      // (Read it, and it can be his.)
      expect(share(good!.filter((s) => s.end?.kind === "picked"), (s) => !!s.on), f).toBeGreaterThan(0.7);
    }
  }, 30_000);
  it("every ball comes to an end, is thrown once, and nobody is ever put somewhere else", () => {
    let most = 0, of: unknown = null;
    const at = new Map<string, [number, number]>();
    const o = cover("C", 0.6, "average", 80, (s) => {
      if (of !== s) (of = s), at.clear();
      for (const e of s.ents) {
        const p = at.get(e.id);
        if (p) most = Math.max(most, Math.hypot(e.x - p[0], e.y - p[1]));
        at.set(e.id, [e.x, e.y]);
      }
    });
    expect(most).toBeLessThan(0.4);
    for (const s of o) {
      expect(s.end).toBeTruthy();
      expect(s.free.events.filter((e) => e.startsWith("read:")).length).toBe(1);
      expect(factsOf(s)?.cover).toBe(true);
      if (s.carry) expect(s.carry.over).toBeTruthy();
      if (s.carry?.over === "tackled") expect(s.free.events.filter((e) => e.startsWith("tackle:")).length).toBe(1);
    }
  });
  it("an interception goes back to the end zone he has been looking at, the receiver runs for the other end", () => {
    const o = cover("B", 0.3, "good", 200), back = o.filter((s) => s.end?.kind === "picked" && s.carry?.over === "touchdown"), away = o.filter((s) => s.end?.kind === "caught" && s.carry!.yards > 3);
    expect(back.length).toBeGreaterThan(3);
    for (const s of back) expect(s.me.y).toBeGreaterThan(s.carry!.y);
    for (const s of away) expect(s.wr.y).toBeLessThan(s.carry!.y);
  });
  it("he comes at him before he breaks, each of the four ways", () => {
    setParkField("lot");
    for (const b of BREAKS) {
      const s = coverOne({ off: L[0]!, def: L[1]!, play, rng: makeRng(4) }, b, 1, 0, "B"), y0 = s.wr.y, x0 = s.wr.x;
      s.snap();
      for (let i = 0; i < 45; i++) s.step();
      expect(y0 - s.wr.y, b).toBeGreaterThan(4);
      expect(Math.abs(s.wr.x - x0), b).toBeLessThan(0.1);
      const y1 = s.wr.y;
      for (let i = 0; i < 70; i++) s.step();
      if (b === "out") expect(s.wr.x - x0).toBeGreaterThan(2);
      if (b === "in") expect(s.wr.x - x0).toBeLessThan(-2);
      if (b === "go") expect(y1 - s.wr.y).toBeGreaterThan(5);
      if (b === "back") expect(y1 - s.wr.y).toBeLessThan(4);
    }
  });
});
