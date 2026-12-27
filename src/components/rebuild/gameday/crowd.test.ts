import { describe, expect, it } from "vitest";
import { between, type Body, CROWD, goHome, keepApart, nearest } from "./crowd";

const G = 1 / 60;
/** So many pictures of it; `walks` moves the men between them. */
const run = (men: Body[], pictures: number, walks: (men: Body[], n: number) => void = () => undefined, each: (men: Body[]) => void = () => undefined) => {
  for (let n = 0; n < pictures; n++) {
    walks(men, n);
    const by = keepApart(men, G);
    for (const m of men) [m.sx, m.sy] = by.get(m.id)!;
    each(men);
  }
  return men;
};
const at = (m: Body) => ({ x: m.x + m.sx, y: m.y + m.sy }), far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const man = (id: string, x: number, y: number, more: Partial<Body> = {}): Body => ({ id, x, y, sx: 0, sy: 0, ...more });
const lying = [{ a: { x: 20, y: 30 }, b: { x: 22.5, y: 30 } }];

describe("the crowd round the ball", () => {
  it("nobody stands in the one who lies, nor in another, and the one who lies isn't moved", () => {
    const men = run([man("r", 21, 30, { still: true, lies: lying }), man("a", 20.4, 30.2), man("b", 21.5, 29.8), man("c", 22.3, 30.1), man("d", 22.2, 30.4)], 60);
    expect([men[0]!.sx, men[0]!.sy]).toEqual([0, 0]);
    for (const [i, m] of men.entries()) {
      if (!i) continue;
      expect(far(at(m), nearest(lying[0]!, at(m)))).toBeGreaterThan(CROWD.lying - 0.15);
      for (const o of men.slice(i + 1)) expect(far(at(m), at(o))).toBeGreaterThan(CROWD.standing - 0.15);
    }
  });
  it("whoever has room stays exactly where he is", () => {
    expect([...keepApart([man("a", 10, 10), man("b", 14, 10), man("r", 12, 15, { still: true })], G).values()]).toEqual([[0, 0], [0, 0], [0, 0]]);
  });
  it("a step at a time, no jump; and back to his place once there is room", () => {
    let most = 0, was = { x: 21, y: 30.3 };
    const men = [man("r", 21, 30, { still: true, lies: lying }), man("a", 21, 30.3)];
    run(men, 40, undefined, ([, a]) => ((most = Math.max(most, far(at(a!), was))), (was = at(a!))));
    expect(most).toBeLessThanOrEqual(CROWD.pace * G + 1e-6);
    men[0]!.lies = undefined;
    men[0]!.x = 40;
    run(men, 240);
    expect(Math.hypot(men[1]!.sx, men[1]!.sy)).toBeLessThan(0.1);
  });
  it("his way leads over somebody who lies: he walks round him and is never drawn on him", () => {
    let near = 9;
    const men = run([man("r", 21, 30, { still: true, lies: lying }), man("a", 20.8, 34)], 150, ([, a], n) => (a!.y = Math.max(26, 34 - n * 0.08)), ([, a]) => (near = Math.min(near, far(at(a!), nearest(lying[0]!, at(a!))))));
    run(men, 240, undefined, ([, a]) => (near = Math.min(near, far(at(a!), nearest(lying[0]!, at(a!))))));
    expect(near).toBeGreaterThan(CROWD.lying - 0.25);
    expect(at(men[1]!).y).toBeLessThan(28.5);
  });
  it("two who hold each other move as one", () => {
    const [, a, b] = run([man("r", 21, 30, { still: true, lies: lying }), man("a", 21, 30.6, { holds: "b" }), man("b", 21, 31.1, { holds: "a" })], 60);
    expect(far(at(a!), at(b!))).toBeCloseTo(0.5, 2);
    expect(at(a!).y).toBeGreaterThan(31.4);
  });
  it("nobody is pushed over a line: beside a man at the side line he goes behind him or in front, and never through him", () => {
    const field = { x0: 0, x1: 53.3, y0: -30, y1: 90 };
    for (const y of [29.8, 30.2]) {
      const men = [man("r", 1.2, 30, { still: true }), man("a", 0.6, y)];
      for (let n = 0; n < 90; n++) {
        const by = keepApart(men, G, field);
        for (const m of men) [m.sx, m.sy] = by.get(m.id)!;
        expect(at(men[1]!).x).toBeGreaterThanOrEqual(CROWD.line - 1e-9);
        expect(Math.sign(at(men[1]!).y - 30)).toBe(Math.sign(y - 30));
      }
      expect(far(at(men[1]!), { x: 1.2, y: 30 })).toBeGreaterThan(CROWD.runner - 0.15);
    }
    // (Who stands out there by the rules stays there.)
    expect(keepApart([man("a", -0.5, 10)], G, field).get("a")).toEqual([0, 0]);
  });
  it("the crowd is over: back to his place in about half a second, never at once", () => {
    let s: [number, number] = [3, -1.5], n = 0;
    for (; Math.hypot(...s) > 0.1; n++) {
      const was = s;
      s = goHome(s, G);
      expect(Math.hypot(s[0] - was[0], s[1] - was[1])).toBeLessThanOrEqual(CROWD.pace * G + 1e-9);
    }
    expect([n * G > 0.35, n * G < 0.85]).toEqual([true, true]);
  });
  it("nobody stands between the two and the camera: each goes out to his own side", () => {
    const men = [man("r", 21, 30, { still: true, lies: lying }), man("a", 20.7, 27), man("b", 21.6, 26.5), man("c", 21, 34)], gate = { at: { x: 21.2, y: 30 }, to: { x: 21.2, y: 20 } };
    for (let n = 0; n < 60; n++) {
      const by = keepApart(men, G, undefined, gate);
      for (const m of men) [m.sx, m.sy] = by.get(m.id)!;
    }
    expect(at(men[1]!).x).toBeLessThan(21.2 - CROWD.gate + 0.15);
    expect(at(men[2]!).x).toBeGreaterThan(21.2 + CROWD.gate - 0.15);
    expect([men[3]!.sx, men[3]!.sy]).toEqual([0, 0]);
  });
  it("knows who lies between two places", () => {
    expect([between(lying[0]!, { x: 21, y: 33 }, { x: 21, y: 27 }), between(lying[0]!, { x: 30, y: 33 }, { x: 30, y: 27 }), between(lying[0]!, { x: 21, y: 33 }, { x: 22, y: 31 })]).toEqual([true, false, false]);
  });
});
