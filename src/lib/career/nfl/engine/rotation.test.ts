import { describe, expect, it } from "vitest";
import type { FootballPos } from "@/lib/career/contract";
import { makeRng } from "@/lib/games/rng";
import { Rotation, useOf, WHY, type Spot, type Why } from "./rotation";

/** A made-up game for one side of the ball: about eleven drives of ordinary downs. */
const game = (pos: FootballPos, share: number, seed: number, margin = 3) => {
  const r = makeRng(seed);
  const c = new Rotation(pos, share, seed, 50);
  const log: { on: boolean; why: Why | null; s: Spot }[] = [];
  for (let drive = 1; drive <= 11; drive++) {
    let [down, togo, yl] = [1, 10, 25];
    const [q, from] = [1 + Math.floor((drive - 1) / 2.75), 900 - ((drive * 317) % 700)];
    for (let k = 0; k < 14; k++) {
      const s = { drive, q, clock: Math.max(5, from - k * 30), down, togo, yl, margin };
      const why = c.next(s);
      log.push({ on: !why, why, s });
      const y = r.int(9) - 1;
      [yl, togo] = [yl + y, togo - y];
      if (yl >= 100) break;
      if (togo <= 0) [down, togo] = [1, Math.min(10, 100 - yl)];
      else if (++down > 3) break;
    }
  }
  return log;
};
const rate = (l: { on: boolean }[]) => l.filter((x) => x.on).length / Math.max(1, l.length);
const all = (pos: FootballPos, share: number, margin?: number) => Array.from({ length: 60 }, (_, i) => game(pos, share, i + 1, margin));

describe("career football: who is on the field", () => {
  it("over a season he plays about the share he has earned, at every position", () => {
    for (const pos of ["RB", "WR", "TE", "EDGE", "LB", "CB", "S"] as const)
      for (const share of [0.25, 0.4, 0.6, 0.8]) expect(Math.abs(rate(all(pos, share).flat()) - share), `${pos} ${share}`).toBeLessThan(0.07);
    for (const share of [0.2, 0.5]) expect(Math.abs(rate(all("QB", share).flat()) - share), `QB ${share}`).toBeLessThan(0.13);
  });
  it("a starter plays every snap, a man with no role none", () => {
    expect(rate(all("RB", 1).flat())).toBe(1);
    expect(rate(all("RB", 0).flat())).toBe(0);
  });
  it("in every game he gets on, and nobody runs on and off every play", () => {
    for (const pos of ["RB", "WR", "EDGE"] as const) {
      let [spells, on] = [0, 0];
      for (const g of all(pos, 0.5)) {
        expect(g.some((x) => x.on)).toBe(true);
        g.forEach((x, i) => ((on += +x.on), (spells += +(x.on && !g[i - 1]?.on))));
      }
      expect(on / spells, pos).toBeGreaterThan(1.8);
    }
  });
  it("a third-down back plays third downs, a run-stopper early ones, a pass rusher when they have to throw", () => {
    const third = [1, 2, 3, 4, 5, 6].find((s) => useOf("RB", 0.3, s) === "third")!;
    const split = (pos: FootballPos, share: number, seeds: number[]) => {
      const l = seeds.flatMap((x) => game(pos, share, x));
      const long = (x: { s: Spot }) => x.s.down === 3 && x.s.togo >= 4;
      return [rate(l.filter(long)), rate(l.filter((x) => x.s.down === 1))] as const;
    };
    const many = Array.from({ length: 80 }, (_, i) => i + 1);
    const back = split("RB", 0.3, many.filter((s) => useOf("RB", 0.3, s) === "third"));
    expect(third).toBeGreaterThan(0);
    expect(back[0]).toBeGreaterThan(back[1] + 0.3);
    const edge = split("EDGE", 0.5, many);
    expect(edge[0]).toBeGreaterThan(edge[1] + 0.3);
    const lb = split("LB", 0.5, many);
    expect(lb[1]).toBeGreaterThan(lb[0] + 0.3);
  });
  it("a quarterback comes in for whole drives", () => {
    for (const g of all("QB", 0.4)) for (const d of new Set(g.map((x) => x.s.drive))) expect(new Set(g.filter((x) => x.s.drive === d).map((x) => x.on)).size).toBe(1);
  });
  it("a long run earns a snap off, a fumble the rest of the drive unless he is trusted, and starters sit when it's over", () => {
    const s: Spot = { drive: 3, q: 2, clock: 600, down: 1, togo: 10, yl: 40, margin: 0 };
    const c = new Rotation("RB", 1, 1, 50);
    c.did({ drive: 3, carried: 30, lost: false });
    expect([c.next(s), c.next(s)]).toEqual(["breather", null]);
    c.did({ drive: 3, carried: 4, lost: true });
    expect([c.next(s), c.next(s), c.next({ ...s, drive: 4 })]).toEqual(["fumble", "fumble", null]);
    const star = new Rotation("RB", 1, 1, 80);
    star.did({ drive: 3, carried: 4, lost: true });
    expect(star.next(s)).toBeNull();
    const late = { ...s, q: 4, clock: 200, margin: 31 };
    expect(c.next(late)).toBe("blowout");
    expect(new Rotation("RB", 0.2, 1, 50).next(late)).toBeNull();
  });
  it("there are words for every reason", () => {
    for (const w of Object.values(WHY)) expect(w.length).toBeGreaterThan(10);
  });
});
