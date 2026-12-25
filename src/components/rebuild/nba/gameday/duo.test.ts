import { describe, expect, it } from "vitest";
import { DUO, Duo, type Mate, STEP } from "./duo";

const man = (x: number, z: number, team: number, o: Partial<Mate> = {}): Mate => ({ x, z, tall: 6.5, wt: 215, free: true, going: 0, team, id: `p${x}${z}${team}`, ...o });
const run = (men: Mate[], dead: (f: number) => boolean, secs = 1.2) => {
  const d = new Duo();
  d.want(0, 10, 2, "a", 5);
  const began: [number, string][] = [];
  const seen: { i: number; x: number; z: number; yaw: number; k: number }[][] = [];
  for (let f = 0; f < 240; f++) {
    const r = d.step(men, 11 + f, dead(f), 1 / 60, () => true, () => secs, (i, id) => began.push([i, id]));
    if (r) seen.push(r);
  }
  return { began, seen, over: !d.has(0) && !d.has(1) };
};

describe("two men celebrating together", () => {
  it("are a man and the teammate nearest him, drawn face to face and as far apart as the move wants", () => {
    const men = [man(0, 0, 0), man(5, 0, 0), man(2, 0, 1), man(6, 6, 0)];
    const { began, seen, over } = run(men, () => true);
    expect(began.map((b) => b[0])).toEqual([0, 1]);
    expect(began[0]![1]).toBe(began[1]![1]);
    const best = seen.reduce((a, b) => (b[0]!.k > a[0]!.k ? b : a));
    expect(best[0]!.k).toBeCloseTo(1, 2);
    const gap = 5 + best[1]!.x - best[0]!.x;
    expect(gap).toBeCloseTo((DUO[began[0]![1]]! + 2 * (15 / 90) * 0.05) * 6.5, 1);
    expect(Math.abs(Math.sin((best[1]!.yaw - best[0]!.yaw) / 2))).toBeCloseTo(1, 5);
    expect(over).toBe(true);
  });
  it("don't when play is on, when nobody is near, or when the other man is busy", () => {
    expect(run([man(0, 0, 0), man(5, 0, 0)], () => false).began).toEqual([]);
    expect(run([man(0, 0, 0), man(12, 0, 0), man(3, 0, 1)], () => true).began).toEqual([]);
    expect(run([man(0, 0, 0), man(5, 0, 0, { free: false })], () => true).began).toEqual([]);
  });
  it("leave him to it when nobody comes, once", () => {
    const d = new Duo();
    const alone: number[] = [];
    d.onAlone = (who) => alone.push(who);
    d.want(0, 10, 2, "a", 5);
    for (let f = 0; f < 60; f++) d.step([man(0, 0, 0), man(5, 0, 0, { free: false })], 11 + f, true, 1 / 60, () => true, () => 1, () => undefined);
    expect(alone).toEqual([0]);
  });
  it("part smoothly as soon as play starts again, and are never moved far", () => {
    const { seen, over } = run([man(0, 0, 0), man(7, 0, 0)], (f) => f < 50);
    expect(over).toBe(true);
    let was = [0, 0];
    for (const s of seen) {
      const now = s.map((p) => Math.hypot(p.x, p.z) * p.k);
      now.forEach((x, i) => { expect(x).toBeLessThanOrEqual(STEP); expect(Math.abs(x - was[i]!)).toBeLessThan(0.2); });
      was = now;
    }
    expect(Math.max(...was)).toBeLessThan(0.2);
  });
});
