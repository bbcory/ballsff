import { beforeEach, describe, expect, it } from "vitest";
import { gone, he, pals } from "./notice";
import { Loop, Patience, Strollers, WIDE } from "./strollers";

const figs = { walker: () => undefined };
/** People on a pavement and across a road, each on a way of their own. */
const street = (more: () => { x: number; z: number; r: number }[] = () => []) => {
  const s = new Strollers(() => true, more);
  const ways: [number, number, number, number][] = [[0, 0, 0, 24], [0, 24, Math.PI, 24], [0.5, 6, 0, 20], [-8, 12, Math.PI / 2, 17], [9, 12.5, -Math.PI / 2, 17], [-0.6, 18, Math.PI, 18], [-8, 5, Math.PI / 2, 16], [2, 0, 0, 26]];
  ways.forEach(([x, z, turn, far], i) => s.add({ figs, i, x, z, turn, far, stride: 4.6, pace: 4.4, off: (i * 13) % (2 * far) }));
  return s;
};
const put = (x: number, z: number) => Object.assign(he, { x, z, y: 0, vx: 0, vz: 0, on: true });
function run(s: Strollers, secs: number, each?: (t: number) => void) {
  let nearest = 99;
  let toHim = 99;
  let worst = 0;
  const still = s.all.map(() => 0);
  let longest = 0;
  const was = s.all.map((w) => [w.px, w.pz, w.h] as [number, number, number]);
  for (let t = 0; t < secs; t += 1 / 60) {
    each?.(t);
    s.step(t);
    s.all.forEach((w, i) => {
      if (t > 1) {
        if (he.on) toHim = Math.min(toHim, Math.hypot(w.px - he.x, w.pz - he.z));
        for (const o of s.all.slice(i + 1)) nearest = Math.min(nearest, Math.hypot(o.px - w.px, o.pz - w.pz));
        worst = Math.max(worst, Math.hypot(w.px - was[i]![0], w.pz - was[i]![1]));
      }
      still[i] = Math.hypot(w.px - was[i]![0], w.pz - was[i]![1]) < 0.004 ? still[i]! + 1 / 60 : 0;
      longest = Math.max(longest, still[i]!);
      was[i] = [w.px, w.pz, w.h];
    });
  }
  return { nearest, toHim, worst: worst * 60, longest };
}
beforeEach(() => gone());

describe("those who walk in the City", () => {
  it("nobody goes through anybody, and nobody stands stuck", () => {
    const r = run(street(), 180);
    expect(r.nearest).toBeGreaterThan(1.15);
    expect(r.longest).toBeLessThan(2);
    expect(r.worst).toBeLessThan(11);
  });
  it.each([[0, 12], [0.8, 4], [-3, 12], [2, 20]])("he stands in their way at %f, %f: they go round him", (x, z) => {
    put(x, z);
    const s = street();
    const from = s.all.map((w) => w.went);
    const r = run(s, 120);
    expect(r.toHim).toBeGreaterThan(WIDE + 0.9);
    expect(r.nearest).toBeGreaterThan(1.1);
    // (The longest anybody stands: a moment at the end of his way, or to let somebody by.)
    expect(r.longest).toBeLessThan(2);
    // (And everybody still gets about.)
    s.all.forEach((w, i) => expect(w.went - from[i]!).toBeGreaterThan(200));
  });
  it("a friend stands in their way: they go round him too", () => {
    pals.push({ x: 0, z: 12, r: 1.4, vx: 0, vz: 0 });
    const s = street();
    let least = 99;
    run(s, 120, (t) => {
      if (t > 1) for (const w of s.all) least = Math.min(least, Math.hypot(w.px, w.pz - 12));
    });
    pals.length = 0;
    expect(least).toBeGreaterThan(WIDE + 0.9);
  });
  it("he runs through the middle of them: he is touched by nobody who could help it, and they carry on", () => {
    put(0, 30);
    const s = street();
    const r = run(s, 60, (t) => put(Math.sin(t * 0.9) * 6, 12 + Math.cos(t * 0.7) * 11));
    expect(r.toHim).toBeGreaterThan(0.9);
    expect(r.worst).toBeLessThan(14);
  });
  it("he comes on a skateboard, nearly twice as fast: whoever walks toward him is out of his line before he is there", () => {
    for (const off of [-0.8, 0, 0.8]) {
      const s = new Strollers();
      s.add({ figs, i: 0, x: off, z: 0, turn: 0, far: 60, stride: 4.6, pace: 4.4, off: 0 });
      let least = 99;
      for (let t = 0; t < 6; t += 1 / 60) {
        const z = 110 - 30 * t;
        Object.assign(he, { x: 0, z, y: 0, vx: 0, vz: -30, on: true, board: true });
        s.step(t);
        least = Math.min(least, Math.hypot(s.all[0]!.px, s.all[0]!.pz - z));
      }
      he.board = false;
      expect(least, `off by ${off}`).toBeGreaterThan(WIDE + 0.95);
    }
  });
  it("Dad stops before he walks into him, and then goes round", () => {
    const at = (s: number) => [0, s, 0] as const;
    const l = new Loop(4, at, () => []);
    put(0, 20);
    let [least, z] = [99, 0];
    for (let t = 0; t < 30; t += 1 / 60) {
      const p = l.step(t, 1 / 60);
      least = Math.min(least, Math.hypot(p.x - he.x, p.z - he.z));
      z = p.z;
    }
    expect(least).toBeGreaterThan(1.7);
    expect(z).toBeGreaterThan(35);
  });
  it("the porter waits with his truck while he is in the way, and is on time again afterwards", () => {
    const at = (t: number) => ({ x: 0, z: t * 4, turn: 0 });
    const p = new Patience(at, 2.4);
    put(0, 30);
    let least = 99;
    let t = 0;
    for (; t < 14; t += 1 / 60) {
      p.time(t);
      least = Math.min(least, Math.abs(30 - at(p.now).z));
    }
    expect(least).toBeGreaterThan(3.5);
    put(9, 30);
    for (; t < 40; t += 1 / 60) p.time(t);
    expect(t - p.now).toBeLessThan(0.05);
  });
});
