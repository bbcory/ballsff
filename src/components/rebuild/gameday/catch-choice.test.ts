import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { ASIDE, type Asked, BESIDE, BROUGHT, chooseCatch, fits } from "./catch-choice";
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
  it("takes the deep one over the shoulder beside his helmet, where it is seen from behind, and not twice the same", () => {
    let last: string[] = [];
    for (let n = 0; n < 12; n++) {
      const one = chooseCatch(ball({ n, stance: "run", way: "away", at: [0.26, 0, 0.76], hands: "both", foe: null }), last)!;
      expect(Math.abs(HANDS_AT[one.id]![1])).toBeGreaterThanOrEqual(BESIDE);
      expect(one.id).not.toBe(last[0]);
      last = [one.id, ...last].slice(0, 8);
    }
  });
  it("has its hands where the ball is, within what a body can be brought", () => {
    for (const c of thrown(300)) {
      const x = chooseCatch(c, []);
      if (!x) continue;
      const [a, r, u] = HANDS_AT[x.id]!;
      expect(Math.hypot(c.at3.ahead - a, c.at3.right - (x.flip ? -r : r))).toBeLessThanOrEqual((c.way === "away" && Math.abs(r) >= BESIDE ? ASIDE : BROUGHT) + 1e-9);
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
