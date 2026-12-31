import { describe, expect, it } from "vitest";
import { APART, beside, COMES, groupFor, GROUPS, isBig, leaves, pairFor, PHOTO, posed, shotOf, shotRound, whole, type Fan } from "./group-td";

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
  it("the rest stand beside, clear of the group and of each other, and nobody crosses before it", () => {
    for (const way of [1, -1]) {
      const rest = Array.from({ length: 8 }, (_, i) => beside({ x: 26, y: 104 }, { x: 22 + i * 1.3, y: 104 + ((i % 3) - 1) * 2 }, way, 3.5, i, 53.3));
      for (const [i, a] of rest.entries()) {
        expect(Math.abs(a.x - 26) > 3.5 + APART || (a.y - 104) * way < -4).toBe(true);
        expect((a.y - 104) * way).toBeLessThan(0);
        for (const b of rest.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1);
      }
    }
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

describe("the picture of them", () => {
  const row = (n: number) => Array.from({ length: n }, (_, i) => ({ x: 26 + (i - (n - 1) / 2) * 1.6, y: 104 }));
  it("is near enough that a man is about half as high as it, and all of them are in it", () => {
    for (const n of [2, 3, 5]) {
      const s = shotOf(row(n), 2.1, 50, 844 / 390), high = 2 * Math.tan((50 * Math.PI) / 360) * s.back, across = (n - 1) * 1.6;
      expect(2.1 / high).toBeGreaterThan(0.4);
      expect(2.1 / high).toBeLessThan(0.56);
      expect((high * 844) / 390).toBeGreaterThan(across + 1.6);
      expect(s.fx).toBeCloseTo(26);
    }
  });
  it("has nobody of the other side in front of them", () => {
    for (const way of [1, -1]) for (const [x, y] of [[26, 104 + way * 2], [24, 104], [29, 104 - way], [27, 104 - way * 5]] as const) {
      const to = leaves({ x: 26, y: 104 }, { x, y }, way, 53.3);
      expect(Math.abs(to.x - 26) > 9 || (to.y - 104) * way < -10).toBe(true);
    }
  });
  it("holds still for the photo, and goes on after it", () => {
    const at = PHOTO.still / PHOTO.rate;
    expect(posed(at + 0.05)).toBe(posed(at + PHOTO.hold - 0.05));
    expect(posed(at + PHOTO.hold + 0.2)).toBeCloseTo(PHOTO.still + 0.2);
    for (let t = 0; t < 3; t += 0.02) expect(posed(t + 0.02)).toBeGreaterThanOrEqual(posed(t));
  });
});

it("nobody is cut off at the edge of the picture, on any phone, wherever the picture has swung to", () => {
  for (const aspect of [568 / 320, 667 / 375, 844 / 390, 1180 / 820])
    for (const g of GROUPS) {
      const spots = [{ x: 26, y: 105 }, ...g.places.map((p) => ({ x: 26 + p.l, y: 105 + p.f }))], c = shotOf(spots, 2.05, 45, aspect), half = Math.tan((45 * Math.PI) / 360);
      for (const o of [-0.16, 0, 0.16])
        for (const s of spots) {
          const [x, y] = [s.x - c.fx, s.y - c.fy], over = Math.abs(x * Math.cos(o) - y * Math.sin(o)) + 1.2;
          expect(over, g.id).toBeLessThan((c.back - y * Math.cos(o) - x * Math.sin(o)) * half * aspect);
        }
    }
});

it("those who only stand by are all in the picture or not in it at all, wherever on the field it happens", () => {
  for (const aspect of [568 / 320, 667 / 375, 844 / 390, 1180 / 820])
    for (const g of GROUPS)
      for (const x of [4.5, 10, 18, 26, 35, 44, 48.5])
        for (const way of [1, -1]) {
          const spots = [{ x, y: 105 }, ...g.places.map((p) => ({ x: x + p.l, y: 105 + p.f * way }))], c = shotOf(spots, 2.05, 45, aspect), across = Math.tan((45 * Math.PI) / 360) * aspect, xs = spots.map((s) => s.x), half = (Math.max(...xs) - Math.min(...xs)) / 2, mid = { x: c.fx, y: c.fy };
          for (let i = 0; i < 6; i++) {
            const p = whole(beside(mid, { x: x - 6 + i * 2.4, y: 104 - (i % 3) }, way, half, i, 53.3), mid, way, half, c.back, across, i, 53.3);
            expect(p.x).toBeGreaterThan(0.5), expect(p.x).toBeLessThan(52.8);
            for (const o of [-0.16, 0, 0.16]) {
              // (Seen from `way`: across, and how much further off than the middle.)
              const [l, f] = [p.x - mid.x, (p.y - mid.y) * way], [u, deep] = [l * Math.cos(o) - f * Math.sin(o), c.back - (f * Math.cos(o) + l * Math.sin(o))], edge = deep * across;
              expect(Math.abs(u) + 0.9 < edge || Math.abs(u) - 0.9 > edge, `${g.id} x${x} way${way} #${i} ${u.toFixed(1)} of ${edge.toFixed(1)}`).toBe(true);
            }
          }
        }
});

it("those round one man are whole in what the card leaves, from every side, on every phone, and near", () => {
  for (const aspect of [568 / 320, 667 / 375, 844 / 390, 1180 / 820]) for (const free of [1, 0.62, 0.53]) for (const side of [1, -1] as const)
    for (let o = -1.4; o <= 1.41; o += 0.2) for (let n = 0; n < 12; n++) {
      const men = [{ x: 26, y: 60 }, ...[-0.75, 0.75, -1.7, 1.7].slice(0, 2 + (n % 3)).map((a, i) => ({ x: 26 + Math.sin(a + n) * (1.75 + i * 0.2), y: 60 + Math.cos(a + n) * (1.75 + i * 0.2) }))], fov = (Math.atan(Math.tan(41 * Math.PI / 180) / aspect) * 360) / Math.PI, c = shotRound(men, 2.05, fov, aspect, side, o, free), across = Math.tan((41 * Math.PI) / 180);
      const eye = [c.fx + Math.sin(o) * c.back, c.fy - side * Math.cos(o) * c.back] as const;
      for (const m of men) {
        const [dx, dy] = [m.x - eye[0], m.y - eye[1]], deep = -dx * Math.sin(o) + dy * side * Math.cos(o), u = Math.abs(dx * Math.cos(o) + dy * side * Math.sin(o));
        expect(u + 0.9, `${aspect.toFixed(2)} ${free} ${side} ${o.toFixed(1)}`).toBeLessThan(deep * across * free);
      }
      expect(c.back).toBeLessThan(free === 1 ? 8.2 : free > 0.6 ? 10 : 11.5);
    }
});
