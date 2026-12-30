import { describe, expect, it } from "vitest";
import { APART, behind, COMES, type Fan, GROUPS, groupFor, isBig, pairFor } from "./group-td";

const fan = (id: string, x: number, y: number, wt = 215): Fan => ({ id, x, y, wt });
const some = (n: number) => { let s = 7 + n * 31; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); return { star: fan("s", 1 + r() * 51, 101 + r() * 8), mates: Array.from({ length: 6 }, (_, i) => fan(`m${i}`, r() * 53, 92 + r() * 17, 180 + r() * 150)) }; };
const all = Array.from({ length: 400 }, (_, n) => ({ ...some(n), n })).map((o) => ({ ...o, g: groupFor(o.star, o.mates, { x: 26, y: 85 }, 53.3, o.n * 97, o.n) })).filter((o) => o.g);

describe("a touchdown together", () => {
  it("every place is an arm's length and more from the next, and on the field", () => {
    expect(all.length).toBeGreaterThan(100);
    for (const { g } of all) g!.spots.forEach((a, i) => {
      expect(a.x).toBeGreaterThan(0.5), expect(a.x).toBeLessThan(52.8);
      g!.spots.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(APART - 1e-9));
    });
  });
  it("the rest stand behind, clear of the group and of each other", () => {
    const rest = Array.from({ length: 6 }, (_, i) => behind({ x: 26, y: 104 }, Math.PI, i, 6, 53.3));
    rest.forEach((a, i) => { expect(a.y).toBeGreaterThan(106.5); rest.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(APART)); });
  });
  it("each of the five comes up, never the one before again", () => {
    expect(new Set(all.map((o) => o.g!.id)).size).toBe(GROUPS.length);
const many = some(3), near = many.mates.map((m, i) => ({ ...m, x: many.star.x + i - 2, y: many.star.y - 3 }));
    const done = new Set<string>();
    for (let n = 0; n < GROUPS.length; n++) { const id = groupFor(many.star, near, { x: 26, y: 85 }, 53.3, 5, n, done)!.id; expect(done.has(id)).toBe(false); done.add(id); }
  });
  it("nobody comes from far away, and two alone are no group", () => {
    for (const { star, mates, g } of all) for (const s of g!.spots.slice(1)) { const m = mates.find((x) => x.id === s.id)!; expect(Math.hypot(m.x - star.x, m.y - star.y)).toBeLessThan(COMES); }
    for (let n = 0; n < 50; n++) expect(groupFor(fan("s", 20, 104), [fan("a", 22, 104)], { x: 26, y: 85 }, 53.3, n, n)).toBeNull();
  });
  it("two of them stand as far apart as the move is made for, face to face, and he waits for the nearest", () => {
    const duo = { clHug: [1.1, 0.12], clWave: [2.4, 0] } as const, g = pairFor(fan("s", 20, 104), [fan("far", 28, 104), fan("near", 17, 103)], { x: 20, y: 114 }, 53.3, 3, 1, duo)!;
    const [a, b] = g.spots as [(typeof g.spots)[0], (typeof g.spots)[0]], [gap, side] = duo[g.id as "clHug"];
    expect(b.id).toBe("near");
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(Math.hypot(gap, side), 6);
    expect(Math.cos(a.face - b.face)).toBeCloseTo(-1, 6);
    expect(Math.abs(a.y - b.y)).toBeLessThan(0.2);
    // (Each to his own left of the line between them.)
    const hug = pairFor(fan("s", 20, 104), [fan("m", 17, 103)], { x: 20, y: 114 }, 53.3, 3, 1, { clHug: [1.1, 0.2] })!, [p, q] = hug.spots as [typeof a, typeof a];
    expect((p.x - q.x) * -Math.cos(p.face) + (p.y - q.y) * Math.sin(p.face)).toBeCloseTo(0.2, 6);
    expect(pairFor(fan("s", 20, 104), [fan("far", 40, 104)], { x: 20, y: 114 }, 53.3, 3, 1, duo)).toBeNull();
  });
  it("a long one and one taken back are for all of them", () => {
    expect([isBig(30, false, 1, 1), isBig(2, true, 1, 1)]).toEqual([true, true]);
    const short = Array.from({ length: 300 }, (_, n) => isBig(1, false, 9, n)).filter(Boolean).length;
    expect(short).toBeGreaterThan(40), expect(short).toBeLessThan(150);
  });
  it("their ways to it don't cross", () => {
    const side = (a: Fan, b: { x: number; y: number }, c: { x: number; y: number }) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    for (const { mates, g } of all) { const w = g!.spots.slice(1).map((s) => [mates.find((m) => m.id === s.id)!, s] as const); w.forEach(([p, q], i) => w.slice(i + 1).forEach(([r, t]) => expect(side(p, q, r) * side(p, q, t) < 0 && side(r, t, p) * side(r, t, q) < 0).toBe(false))); }
  });
});
