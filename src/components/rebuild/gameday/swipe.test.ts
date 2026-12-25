import { describe, expect, it } from "vitest";
import { makeRng, type Rng } from "@/lib/games/rng";
import { rushFor, SwipeReader, type Swipe } from "./swipe";

/**
 * Thumb paths made to look like real ones (nobody's recorded thumb): where it lands it rolls a few pixels; it swings on its joint, so
 * a straight swipe is a shallow arc; it speeds up and slows down; it shakes a little; the phone reads it 60 or 120 times a second and
 * rounds to a pixel or half of one. Swipes are 26 to 150 px, up to 32 degrees off true, at any speed; circles 17 to 52 px across the
 * radius, squashed, started anywhere, either way round, some not closed.
 */
type Pt = [t: number, x: number, y: number];
const AIM = { right: 0, down: 90, left: 180, up: 270 } as const;
const readings = (r: Rng, at: (u: number) => [number, number], length: number, speed: number): Pt[] => {
  const hz = r.next() < 0.5 ? 60 : 120;
  const grid = r.next() < 0.5 ? 1 : 2;
  const ms = Math.max(30, (length / speed) * 1000);
  const [rx, ry] = [r.normal() * 1.6, r.normal() * 1.6];
  const out: Pt[] = [];
  const shift = r.next();
  for (let i = 0; ; i++) {
    const t = Math.min(ms, ((i + (i ? shift : 0)) * 1000) / hz);
    const u = t / ms;
    // Slow, fast, slow.
    const s = u < 1 ? u * u * (3 - 2 * u) * 0.6 + u * 0.4 : 1;
    const [x, y] = at(s);
    const roll = Math.min(1, t / 40);
    out.push([t, Math.round((x + rx * roll + r.normal() * 0.35) * grid) / grid, Math.round((y + ry * roll + r.normal() * 0.35) * grid) / grid]);
    if (t >= ms) return out;
  }
};
const swipe = (r: Rng, way: keyof typeof AIM): Pt[] => {
  const len = 26 + r.next() ** 1.5 * 124;
  const slant = Math.max(-32, Math.min(32, r.normal() * 13));
  const a = ((AIM[way] + slant) * Math.PI) / 180;
  // The joint it swings on is 130 to 400 px away.
  const bend = (r.next() < 0.5 ? -1 : 1) * (len / (130 + r.next() * 270));
  const speed = 160 * 14 ** r.next();
  return readings(r, (u) => {
    const h = a - bend / 2 + (bend * u) / 2;
    return [Math.cos(h) * len * u, Math.sin(h) * len * u];
  }, len, speed);
};
const circle = (r: Rng): Pt[] => {
  const rad = 17 + r.next() * 35;
  const flat = 0.72 + r.next() * 0.5;
  const from = r.next() * Math.PI * 2;
  const way = r.next() < 0.5 ? -1 : 1;
  const round = 0.78 + r.next() * 0.5;
  const at = (u: number): [number, number] => {
    const k = from + way * u * round * Math.PI * 2;
    return [(Math.cos(k) - Math.cos(from)) * rad, (Math.sin(k) - Math.sin(from)) * rad * flat];
  };
  return readings(r, at, rad * Math.PI * 2 * round, 250 * 6 ** r.next());
};
const tap = (r: Rng): Pt[] => {
  const ms = 40 + r.next() * 170;
  const out: Pt[] = [];
  const [dx, dy] = [r.normal() * 2, r.normal() * 2];
  for (let t = 0; t <= ms; t += 16) out.push([t, Math.round((dx * t) / ms), Math.round((dy * t) / ms)]);
  return out;
};
/** Everything it said, with when and how far the thumb had gone. */
const read = (pts: Pt[]) => {
  const [t0, x0, y0] = pts[0]!;
  const s = new SwipeReader(t0, x0, y0);
  const out: { w: Swipe; t: number; px: number }[] = [];
  let [len, lx, ly] = [0, x0, y0];
  for (const [t, x, y] of pts.slice(1)) {
    len += Math.hypot(x - lx, y - ly);
    [lx, ly] = [x, y];
    const w = s.move(x, y);
    if (w) out.push({ w, t: t - t0, px: len });
  }
  const [t, x, y] = pts[pts.length - 1]!;
  const w = s.up(t, x, y);
  if (w) out.push({ w, t: t - t0, px: len });
  return out;
};

describe("the runner's right thumb", () => {
  const N = 3000;
  it("reads a rough, short, slanted swipe the right way, at any speed, before it is over", () => {
    const [ms, px]: [number[], number[]] = [[], []];
    for (const way of ["left", "right", "up", "down"] as const) {
      const r = makeRng(11 + way.length * 7);
      let wrong = 0;
      for (let i = 0; i < N; i++) {
        const said = read(swipe(r, way));
        if (said.length !== 1 || said[0]!.w !== way) wrong++;
        else (ms.push(said[0]!.t), px.push(said[0]!.px));
      }
      expect(wrong / N, way).toBeLessThan(0.01);
    }
    for (const a of [ms, px]) a.sort((a, b) => a - b);
    // Half of them within a third of an inch and well under 80 ms.
    expect(px[px.length >> 1]).toBeLessThanOrEqual(34);
    expect(ms[ms.length >> 1]).toBeLessThan(65);
    if (process.env["SAY"]) console.log(`swipes: half by ${px[px.length >> 1]!.toFixed(0)} px and ${ms[ms.length >> 1]!.toFixed(0)} ms, nine in ten by ${px[Math.floor(px.length * 0.9)]!.toFixed(0)} px and ${ms[Math.floor(ms.length * 0.9)]!.toFixed(0)} ms`);
  });
  it("tells a circle from a swipe, either way round, and hardly ever says anything else first", () => {
    const r = makeRng(5);
    let [missed, first] = [0, 0];
    const ms: number[] = [];
    for (let i = 0; i < N * 2; i++) {
      const said = read(circle(r));
      if (said[said.length - 1]?.w !== "spin") missed++;
      else ms.push(said[said.length - 1]!.t);
      if (said[0]?.w !== "spin") first++;
    }
    ms.sort((a, b) => a - b);
    if (process.env["SAY"]) console.log(`circles: missed ${((100 * missed) / N / 2).toFixed(2)}%, something else first ${((100 * first) / N / 2).toFixed(2)}%, half by ${ms[ms.length >> 1]!.toFixed(0)} ms`);
    expect(missed / N / 2).toBeLessThan(0.01);
    // (A very big circle starts out straight: he jukes first and spins a moment later.)
    expect(first / N / 2).toBeLessThan(0.06);
  });
  it("a blocked defender goes the way he is swiped, whichever side of the ball he is on", () => {
    expect((["up", "tap", "right", "left", "down", "spin"] as const).map((w) => rushFor(w, 1))).toEqual([0, 0, 1, 2, null, null]);
    expect((["right", "left"] as const).map((w) => rushFor(w, -1))).toEqual([2, 1]);
  });
  it("a tap is a tap, a thumb left resting is nothing", () => {
    const r = makeRng(9);
    let wrong = 0;
    for (let i = 0; i < N; i++) {
      const said = read(tap(r));
      wrong += +(said.length !== 1 || said[0]!.w !== "tap");
    }
    expect(wrong / N).toBeLessThan(0.02);
    expect(read([[0, 0, 0], [300, 1, 1], [900, 2, 1]])).toEqual([]);
  });
});
