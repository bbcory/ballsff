import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { type Asked, BROUGHT, chooseCatch, fits, ASIDE, goesOn, tightCatch } from "./catch-choice";
import { HANDS_AT } from "./hands-at";

const ball = (o: Partial<Asked> & { at?: [number, number, number] } = {}): Asked => {
  const [ahead, right, high] = o.at ?? [0.3, 0, 0.5];
  return { n: 1, stance: "stand", way: "still", side: "middle", hands: "both", ends: "caught", foe: null, ...o, at3: { ahead, right, high } };
};
/** What a passer throws at a man on his feet. */
function thrown(n: number): Asked[] {
  const r = makeRng(77);
  return Array.from({ length: n }, (_, i) => {
    const stance = r.next() < 0.7 ? "run" : "stand", way = stance === "stand" ? "still" : (["away", "away", "across", "toward"] as const)[r.int(4)]!;
    const right = r.normal() * 0.22, far = Math.abs(right) > 0.35;
    return ball({ n: i, stance, way, at: [0.24 + r.normal() * 0.13, right, 0.58 + r.normal() * 0.2], hands: far ? (right > 0 ? "right" : "left") : "both", foe: r.next() < 0.3 ? { id: "d", far: 1, ahead: 0, right: 0.3, side: "right" as const, hands: false, up: false, feet: 0, press: null, ends: null } : null });
  });
}

describe("which catch for which ball", () => {
  it("takes one both hands can have with both, when there is a man on him, and never has none where there is one", () => {
    const one = /^(ctStab|ctRake|ctScoop1|ctPin|ctOneRun|ctFarOne)$/;
    let had = 0, now = 0;
    for (const c of thrown(400)) {
      const at = { ...c, foe: { ...(c.foe ?? { id: "d", ahead: 0, right: 0.3, side: "right" as const, hands: false, up: false }), far: 1 } } as Asked, a = chooseCatch(at, []), b = tightCatch(at, []);
      if (a) expect(b).not.toBeNull();
      if (at.hands === "both") (had += a && one.test(a.id) ? 1 : 0), (now += b && one.test(b.id) ? 1 : 0);
    }
    expect(had).toBeGreaterThan(3);
    expect(now).toBeLessThan(had / 2);
  });
  it("has one for a ball that comes down his spine as he runs away from it, a step aside; and goes on with it when it is settled anew", () => {
    const c = { n: 1, stance: "run", way: "away", side: "middle", at3: { ahead: -0.07, right: 0, high: 0.76 }, hands: "both", ends: "caught", foe: null } as unknown as Parameters<typeof chooseCatch>[0];
    expect(chooseCatch(c, [])).toBeNull();
    const one = chooseCatch(c, [], ASIDE)!;
    expect(Math.hypot(one.left.ahead, one.left.right)).toBeLessThanOrEqual(ASIDE);
    const anew = goesOn({ ...c, n: 2, at3: { ahead: -0.03, right: -0.03, high: 0.74 } }, one);
    expect([anew?.id, anew?.flip]).toEqual([one.id, one.flip]);
    expect(goesOn({ ...c, at3: { ahead: 0.3, right: 0, high: 0.05 } }, one)).toBeNull();
  });
  it("has its hands where the ball is, within what a body can be brought", () => {
    for (const c of thrown(300)) {
      const x = chooseCatch(c, []);
      if (!x) continue;
      const [a, r, u] = HANDS_AT[x.id]!;
      expect(Math.hypot(c.at3.ahead - a, c.at3.right - (x.flip ? -r : r))).toBeLessThanOrEqual(BROUGHT + 1e-9);
      expect(Math.abs(c.at3.high - u)).toBeLessThanOrEqual(0.2 + 1e-9);
    }
  });
  it("finds one for nearly every ball that comes to a man on his feet", () => {
    const all = thrown(400), none = all.filter((c) => !fits(c).length);
    expect(none.length / all.length).toBeLessThan(0.1);
  });
  it("shows at least 18 different ones in a hundred balls, and never the same twice running where another will do", () => {
    const last: string[] = [], seen = new Set<string>();
    let twice = 0;
    for (const c of thrown(100)) {
      const x = chooseCatch(c, last);
      if (!x) continue;
      if (x.id === last[0] && fits(c).some((y) => y.id !== x.id && y.score <= fits(c)[0]!.score + 0.13)) twice++;
      seen.add(x.id);
      last.unshift(x.id);
      last.length = Math.min(last.length, 8);
    }
    expect(twice).toBe(0);
    expect(seen.size).toBeGreaterThanOrEqual(18);
  });
  it("takes one over the shoulder as he runs away from it, never as he stands and looks at it", () => {
    const over = /^ct(Over|Bucket|Trap|Shoulder|Finger|DropIn|OutFront|Upfield|Stab|OneRun|Pin)$/;
    for (const x of fits(ball({ stance: "stand", at: [0.35, 0, 0.55] }))) expect(x.id).not.toMatch(/^ct(Over|Bucket|Trap|Shoulder|Finger)$/);
    expect(chooseCatch(ball({ stance: "run", way: "away", at: [0.38, 0.05, 0.56] }), [])!.id).toMatch(over);
  });
  it("is the same on every phone, and turned over for the other side", () => {
    const c = ball({ at: [0.2, 0.34, 0.55], hands: "both" }), d = ball({ at: [0.2, -0.34, 0.55], hands: "both" });
    expect(chooseCatch(c, ["ctChest"])).toEqual(chooseCatch(c, ["ctChest"]));
    expect(chooseCatch(c, [])!.id).toBe(chooseCatch(d, [])!.id);
    expect(chooseCatch(c, [])!.flip).toBe(!chooseCatch(d, [])!.flip);
  });
  it("leaves jumps and dives to those who draw them", () => {
    expect(chooseCatch(ball({ stance: "jump", at: [0.1, 0, 1.2] }), [])).toBeNull();
  });
});
