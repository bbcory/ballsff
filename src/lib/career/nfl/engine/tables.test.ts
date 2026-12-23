import { describe, expect, it } from "vitest";
import { CAREER_POSITIONS, type Body, type Build } from "../../contract";
import { growth } from "./growth";
import { engine } from "./index";
import { POOL, floorsOf, spentOf, tables, tidy } from "./tables";

const T = tables();
const POS = CAREER_POSITIONS.nfl;

describe("career football: builder tables", () => {
  it("every launch position has a table with 12 to 16 attributes, each named, noted and in one group", () => {
    expect(Object.keys(engine?.tables ?? {}).sort()).toEqual([...POS].sort());
    for (const pos of POS) {
      const t = T[pos];
      const attrs = t.groups.flatMap((g) => g.attrs);
      expect(attrs.length, pos).toBeGreaterThanOrEqual(12);
      expect(attrs.length, pos).toBeLessThanOrEqual(16);
      expect(new Set(attrs).size, pos).toBe(attrs.length);
      expect(t.groups[0]?.name).toBe("Physical");
      expect(t.groups[1]?.name).toBe("Mental");
      for (const k of attrs) {
        expect(t.attrName[k], `${pos} ${k}`).toBeTruthy();
        expect(t.attrNote[k], `${pos} ${k}`).toBeTruthy();
      }
      for (const l of t.links) expect(attrs.includes(l.a) && attrs.includes(l.b), `${pos} link ${l.a}>${l.b}`).toBe(true);
      expect(t.pool).toBe(POOL);
    }
  });

  it("body decides the maximum and the price: light buys speed, heavy buys strength", () => {
    for (const pos of POS) {
      const t = T[pos];
      const ht = Math.round((t.height[0] + t.height[1]) / 2);
      const [lo, hi] = t.weight(ht);
      const arm = t.arm(ht)[0];
      const light: Body = { ht, wt: lo, arm, hand: "right" };
      const heavy: Body = { ht, wt: hi, arm, hand: "right" };
      expect(t.max("spd", light), pos).toBeGreaterThan(t.max("spd", heavy));
      expect(t.max("str", heavy), pos).toBeGreaterThan(t.max("str", light));
      expect(t.cost("spd", 70, 90, light), pos).toBeLessThan(t.cost("spd", 70, 90, heavy));
      // Awareness has nothing to do with size.
      expect(t.max("awr", light)).toBe(99);
      expect(t.cost("awr", 60, 80, light)).toBe(t.cost("awr", 60, 80, heavy));
      // Each point costs more than the one before, and a cost splits cleanly.
      expect(t.cost("awr", 90, 95, light)).toBeGreaterThan(t.cost("awr", 60, 65, light) * 2);
      expect(t.cost("awr", 60, 80, light)).toBeCloseTo(t.cost("awr", 60, 70, light) + t.cost("awr", 70, 80, light), 0);
      expect(t.cost("awr", 80, 70, light)).toBe(0);
      for (const h of [t.height[0], t.height[1]]) {
        expect(t.weight(h)[1]).toBeGreaterThan(t.weight(h)[0]);
        expect(t.arm(h)[1]).toBeGreaterThan(t.arm(h)[0]);
      }
      expect(t.weight(t.height[1])[0]).toBeGreaterThan(t.weight(t.height[0])[0]);
    }
  });

  it("six starter builds a position: legal, the whole pool spent, close to each other, and a believable senior", () => {
    for (const pos of POS) {
      const t = T[pos];
      expect(t.starters.length, pos).toBeGreaterThanOrEqual(6);
      const tops: number[] = [];
      const names = new Set<string>();
      for (const s of t.starters) {
        const b = s.build;
        expect(tidy(t, b).ceil, `${pos} ${s.name}`).toEqual(b.ceil);
        const spent = spentOf(t, b);
        expect(spent, `${pos} ${s.name}`).toBeLessThanOrEqual(POOL);
        expect(spent, `${pos} ${s.name}`).toBeGreaterThan(POOL - 12);
        const [lo, hi] = t.weight(b.body.ht);
        expect(b.body.wt >= lo && b.body.wt <= hi).toBe(true);
        tops.push(t.overall(b.ceil));
        names.add(s.name);
        // Senior year of high school: 50 to the low 60s. All of it by 26.
        const hs = t.overall(t.start(b, 18));
        expect(hs, `${pos} ${s.name} at 18`).toBeGreaterThanOrEqual(50);
        expect(hs, `${pos} ${s.name} at 18`).toBeLessThanOrEqual(64);
        expect(t.start(b, 26), `${pos} ${s.name}`).toEqual(b.ceil);
        const now = t.start(b, 20);
        for (const k of Object.keys(now)) expect(now[k], `${pos} ${s.name} ${k}`).toBeLessThanOrEqual(b.ceil[k] as number);
        expect(t.archetype(b).name.length).toBeGreaterThan(3);
        expect(t.like(b)).toHaveLength(3);
      }
      expect(names.size).toBe(t.starters.length);
      // The same pool buys the same quality whatever he is built to do.
      expect(Math.max(...tops) - Math.min(...tops), `${pos} ${tops.join(",")}`).toBeLessThanOrEqual(4);
      expect(Math.min(...tops), pos).toBeGreaterThanOrEqual(89);
      expect(Math.max(...tops), pos).toBeLessThanOrEqual(95);
    }
  });

  it("the archetype is named from where the points went", () => {
    const qb = T.QB;
    const body: Body = { ht: 75, wt: 220, arm: 32, hand: "right" };
    const none: Build = tidy(qb, { pos: "QB", body, ceil: {} });
    expect(qb.archetype(none).name).toBe("Balanced Quarterback");
    const arm = tidy(qb, { pos: "QB", body, ceil: { thp: 97, thd: 92 } });
    expect(qb.archetype(arm).name).toBe("Gunslinger");
    const both = tidy(qb, { pos: "QB", body, ceil: { thp: 95, thd: 92, spd: 88, acc: 90, elu: 88, tor: 90 } });
    expect(qb.archetype(both).name).toMatch(/Gunslinger|Scrambler/);
    expect(qb.archetype(both).name.split(" ").length).toBeGreaterThanOrEqual(2);
  });

  it("links lift a floor for free", () => {
    const t = T.WR;
    const body: Body = { ht: 72, wt: 190, arm: 31, hand: "right" };
    const flat = tidy(t, { pos: "WR", body, ceil: {} });
    expect(spentOf(t, flat)).toBe(0);
    const fast = tidy(t, { pos: "WR", body, ceil: { spd: 95 } });
    expect(floorsOf(t, fast)["acc"]).toBeGreaterThan(floorsOf(t, flat)["acc"] as number);
    expect(fast.ceil["acc"]).toBe(floorsOf(t, fast)["acc"]);
    expect(spentOf(t, fast)).toBeCloseTo(t.cost("spd", flat.ceil["spd"] as number, 95, body), 0);
  });

  it("the table functions are quick enough to call on every slider move", () => {
    const t = T.RB;
    const b = t.starters[0]!.build;
    const t0 = performance.now();
    for (let i = 0; i < 300; i++) {
      spentOf(t, b);
      t.archetype(b);
      t.overall(b.ceil);
      t.like(b);
    }
    expect(performance.now() - t0).toBeLessThan(400);
  });

  it("growth: shares add up, gains slow with age, and the body goes 6 to 12 points by 34", () => {
    for (const [g, row] of Object.entries(growth.groups)) expect(Object.values(row).reduce((a, b) => a + b, 0), g).toBeCloseTo(1, 5);
    for (const pos of POS) {
      expect(growth.age(pos, 20).gain).toBeGreaterThan(growth.age(pos, 26).gain);
      expect(growth.age(pos, 26).gain).toBeGreaterThan(growth.age(pos, 33).gain);
      expect(growth.age(pos, 24).fade).toBe(0);
      let lost = 0;
      for (let age = 18; age <= 34; age++) lost += growth.age(pos, age).fade;
      expect(lost, pos).toBeGreaterThanOrEqual(6);
      expect(lost, pos).toBeLessThanOrEqual(pos === "RB" ? 34 : 12);
    }
  });
});
