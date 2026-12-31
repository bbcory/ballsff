import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { Fellow } from "./after";
import { decided, gather, atLens, lastPlans, SEEN, seenFor, type LastWhistle } from "./last-whistle";

const field = (seed: number): Fellow[] => {
  const r = makeRng(seed);
  return Array.from({ length: 22 }, (_, i) => ({ id: `p${i}`, side: i < 11 ? ("o" as const) : ("d" as const), role: ["OL0", "OL1", "OL2", "OL3", "OL4", "QB", "RB", "WR1", "WR2", "SLOT", "TE"][i % 11]!, seed: i * 97 + seed, x: 4 + r.next() * 45, y: r.next() * 26 - 6, down: false }));
};
const end = (o: Partial<LastWhistle> = {}): LastWhistle => ({ won: "o", me: "p5", hero: "p7", big: false, ...o });

describe("the last whistle", () => {
  it("everybody has a way, those who won come to the man who decided it, and none of them stands between him and the camera", () => {
    for (let seed = 1; seed <= 40; seed++)
      for (const see of [1, -1] as const) {
        const men = field(seed), e = end({ big: seed % 2 === 0 }), { ways, twos } = lastPlans(men, e, see), hero = men.find((m) => m.id === "p7")!;
        const pairs = twos.flatMap((t) => [t.a, t.b]);
        for (const m of men) expect(ways.has(m.id) !== pairs.includes(m.id)).toBe(true);
        const spots = men.filter((m) => m.side === "o" && m !== hero && ways.has(m.id)).map((m) => ways.get(m.id)![0]!);
        for (const s of spots.filter((p) => Math.hypot(p.x - hero.x, p.y - hero.y) < 5)) expect(see * (s.y - hero.y)).toBeGreaterThan(-0.4);
        // (A body's width between any two of them, and from him.)
        for (const [i, a] of [hero, ...spots.filter((p) => p.lx === hero.x)].entries()) for (const b of spots.filter((p) => p.lx === hero.x).slice(i)) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1);
        for (const t of twos) expect(Math.hypot(t.x - hero.x, t.y - hero.y)).toBeGreaterThan(3);
      }
  });
  it("few men (the Lot): the beaten near him run off first, round him and never through, and not toward the camera; his own all come", () => {
    for (let seed = 1; seed <= 60; seed++)
      for (const swung of [-1.2, 0, 0.8]) for (const see of [1, -1] as const) {
        const men = field(seed), hero = men[7]!, { ways, twos } = lastPlans(men, end({ clear: true }), see, swung), lens = [Math.sin(swung), -see * Math.cos(swung)] as const;
        expect(twos).toEqual([]);
        for (const m of men.filter((x) => x.side === "d" && Math.hypot(x.x - hero.x, x.y - hero.y) < 11)) {
          const leg = ways.get(m.id)![0]!, own = Math.hypot(m.x - hero.x, m.y - hero.y);
          expect(leg.pace).toBeGreaterThan(6), expect(leg.when ?? 0).toBeLessThan(0.05);
          expect(Math.hypot(leg.x - hero.x, leg.y - hero.y)).toBeGreaterThan(5);
          expect(((leg.x - hero.x) * lens[0] + (leg.y - hero.y) * lens[1]) / 8.5).toBeLessThan(0.6);
          for (let k = 0; k <= 1; k += 0.1) expect(Math.hypot(m.x + (leg.x - m.x) * k - hero.x, m.y + (leg.y - m.y) * k - hero.y)).toBeGreaterThan(Math.min(own, 2.4) - 0.9);
        }
        for (const m of men.filter((x) => x.side === "o" && x !== hero).slice(0, 4)) expect(ways.has(m.id)).toBe(true);
      }
  });
  it("the Lot: a beaten man within three yards of the lens isn't drawn, a winner always is", () => {
    const lens = { x: 0, z: 0 };
    expect([atLens(true, { x: 2, z: 2 }, lens), atLens(true, { x: 2.2, z: 2.2 }, lens), atLens(false, { x: 1, z: 0 }, lens)]).toEqual([true, false, false]);
  });
  it("lost: those who shake hands are one of each, and he himself has nobody in his arms", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const men = field(seed), { ways, twos } = lastPlans(men, end({ won: "d", hero: "p15" }), 1);
      expect(ways.has("p5")).toBe(true);
      for (const t of twos) expect([t.id, ...[t.a, t.b].map((id) => men.find((m) => m.id === id)!.side).sort()]).toEqual(["clLowFive", "d", "o"]);
    }
  });
  it("a field one looks in on: nobody in anybody, and the beaten well off the man it is about", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const men = field(seed), at = { ...men[7]! };
      gather(men, end(), 1);
      expect([men[7]!.x, men[7]!.y]).toEqual([at.x, at.y]);
      for (const a of men) for (const b of men) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.9);
      for (const m of men.slice(11)) expect(Math.hypot(m.x - at.x, m.y - at.y)).toBeGreaterThan(2.5);
    }
  });
  it("who decided it: the last play's man, else he himself on a good day, else their passer; and a tie or a loss is seen the shortest", () => {
    const men = field(1).map((m) => ({ ...m, ovr: 70 + (m.seed % 20) }));
    expect(decided(men, "o", { by: "p8", good: true }, { id: "p6", good: true })).toBe("p8");
    expect(decided(men, "o", { by: "p13", good: true }, { id: "p6", good: true })).toBe("p6");
    expect(decided(men, "o", { by: null, good: false }, { id: "p6", good: false })).toBe("p5");
    expect(men.find((m) => m.id === decided(men, "d", { by: null, good: false }, { id: "p6", good: true }))!.side).toBe("d");
    expect([seenFor(end({ big: true }), "o"), seenFor(end(), "o"), seenFor(end(), "d"), seenFor(end({ won: null }), "o")]).toEqual([SEEN.big, SEEN.won, SEEN.lost, SEEN.lost]);
    expect(Math.min(...Object.values(SEEN).filter((s) => s > 1))).toBeGreaterThan(SEEN.still * 4);
  });
});
