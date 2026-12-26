import { describe, expect, it } from "vitest";
import { firstBasket, firstDone } from "../kept";
import { ParkGame, type ParkSetup } from "./game";
import { oneSetup } from "./one";
import { WIDE } from "./rules";
import { testSquad } from "./teams";

const three = (seed: number, wide = true): ParkSetup => ({ seed: seed * 2, squad: testSquad(), seats: [0], foe: "sunday", ...(wide ? { wide: true } : {}) });
const one = (seed: number, wide = true): ParkSetup => ({ ...oneSetup(testSquad()[0]!, 1, seed * 2), ...(wide ? { wide: true } : {}) });
/** His next shot from where he stands, let go `off` steps from the top. What the bar showed, and whether it went in. */
function shoot(g: ParkGame, off: number) {
  for (let k = 0; k < 4000 && !g.over && !(g.has(0) && g.cleared && !g.checking && g.manOf(0)!.act === "idle" && g.sim.park!.since > 2); k++) g.step();
  if (g.over) return null;
  const me = g.manOf(0)!;
  g.stick(0, 0, 0);
  g.shootDown(0);
  g.step();
  const s = me.shot;
  if (!s || s.kind !== "jumper") return null;
  const seen = { pw: s.pw, gw: s.gw };
  while (me.shot === s && s.t < s.ideal + off - 1) g.step();
  g.shootUp(0);
  const from = g.sim.events.length;
  for (let k = 0; k < 200 && !g.sim.events.slice(from).some((e) => e.k === "make" || e.k === "miss" || e.k === "block"); k++) g.step();
  const end = g.sim.events.slice(from).find((e) => e.k === "make" || e.k === "miss" || e.k === "block");
  return { ...seen, in: end?.k === "make", blocked: end?.k === "block", err: off };
}
const many = (make: (seed: number) => ParkSetup, off: number, n = 40) => {
  const r = Array.from({ length: n }, (_, k) => shoot(new ParkGame(make(k + 1)), off)).filter((x) => !!x);
  return { n: r.length, in: r.filter((x) => x.in).length, blocked: r.filter((x) => x.blocked).length, bar: r[0]! };
};

describe("the very first basket", () => {
  for (const [name, setup] of [["three on three", three], ["one on one", one]] as const)
    it(`${name}: the gold is wide, what is let go in it goes in, and outside it a shot is what it always was`, () => {
      const [inside, late, was] = [many(setup, 8), many(setup, 16), many((s) => setup(s, false), 16)];
      expect(inside.bar.pw).toBe(WIDE);
      expect(inside.bar.gw).toBe(WIDE);
      expect(was.bar.pw).toBeLessThan(5);
      expect(inside.in + inside.blocked).toBe(inside.n);
      // (A sixth of a second and more too late: he misses most of them, as anybody does.)
      expect(late.in / late.n).toBeLessThan(0.5);
      expect(Math.abs(late.in - was.in)).toBeLessThanOrEqual(3);
    });
  it("is over with his first basket, and isn't there unless the door says so", () => {
    const g = new ParkGame(one(3));
    expect(g.wide).toBe(true);
    let r = null;
    for (let k = 0; k < 6 && !r?.in; k++) r = shoot(g, 2);
    expect(r?.in).toBe(true);
    expect(g.wide).toBe(false);
    expect(new ParkGame(one(3, false)).wide).toBe(false);
  });
  it("is kept on the phone: only for somebody new, through a game cut off, and never again", () => {
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    // (Somebody who has played here before never sees it.)
    expect(firstBasket(s, "three", false)).toBe(false);
    expect(firstBasket(s, "one", true)).toBe(true);
    expect(firstBasket(s, "one", false)).toBe(true);
    firstDone(s, "one");
    expect(firstBasket(s, "one", true)).toBe(false);
    // (Each place has its own.)
    expect(firstBasket(s, "three", true)).toBe(true);
    firstDone(s, "three");
    expect(firstBasket(s, "three", true)).toBe(false);
    expect(firstBasket(null, "one", false)).toBe(false);
  });
});
