import { describe, expect, it } from "vitest";
import { CAREER_POSITIONS, HOOPS_ATTRS, type Build } from "../../contract";
import { FEEL, overall22, to14 } from "./attrs";
import { engine } from "./index";
import { allocate, armRange, costOf, floorOf, floorsOf, freshStarters, HEIGHT, LINKS, maxOf, normalWeight, POOL, spentOf, STARTER_OVERALL, TABLES, tidy, weightRange } from "./tables";

const body = (ht: number, wt = 0, arm = 4) => ({ ht, wt: normalWeight(ht) + wt, arm: ht + arm, hand: "right" as const });

describe("career basketball builder", () => {
  it("has a table for every position with all 22 attributes", () => {
    expect(engine?.sport).toBe("nba");
    for (const pos of CAREER_POSITIONS.nba) {
      const t = TABLES[pos];
      expect(t.groups.flatMap((g) => g.attrs).sort()).toEqual([...HOOPS_ATTRS].sort());
      for (const k of HOOPS_ATTRS) {
        expect(t.attrName[k]).toBeTruthy();
        expect(t.attrNote[k]).toBeTruthy();
      }
      expect(t.pool).toBe(POOL);
      expect(t.height).toEqual(HEIGHT[pos]);
    }
  });

  it("keeps every limit and floor in range for every allowed body", () => {
    for (const pos of CAREER_POSITIONS.nba) {
      const [lo, hi] = HEIGHT[pos];
      for (let ht = lo; ht <= hi; ht++) {
        const [w0, w1] = weightRange(ht);
        const [a0, a1] = armRange(ht);
        for (const wt of [w0, w1]) {
          for (const arm of [a0, a1]) {
            const b = { ht, wt, arm, hand: "left" as const };
            for (const k of HOOPS_ATTRS) {
              const max = maxOf(k, b);
              const fl = floorOf(k, b, pos);
              expect(max).toBeGreaterThanOrEqual(45);
              expect(max).toBeLessThanOrEqual(99);
              expect(fl).toBeGreaterThanOrEqual(25);
              expect(fl).toBeLessThan(max);
            }
          }
        }
      }
    }
  });

  it("makes the body a trade: size helps inside and hurts outside", () => {
    const small = body(72);
    const tall = body(86);
    expect(maxOf("spd", small)).toBeGreaterThan(maxOf("spd", tall));
    expect(maxOf("hnd", small)).toBeGreaterThan(maxOf("hnd", tall));
    expect(maxOf("blk", tall)).toBeGreaterThan(maxOf("blk", small));
    expect(maxOf("drb", tall)).toBeGreaterThan(maxOf("drb", small));
    expect(maxOf("str", body(80, 30))).toBeGreaterThan(maxOf("str", body(80, -20)));
    expect(maxOf("spd", body(80, -20))).toBeGreaterThan(maxOf("spd", body(80, 30)));
    expect(maxOf("blk", body(80, 0, 8))).toBeGreaterThan(maxOf("blk", body(80, 0, 0)));
    expect(maxOf("tp", body(80, 0, 0))).toBeGreaterThan(maxOf("tp", body(80, 0, 8)));
  });

  it("charges more the higher the rating, adds up, and stops at the body's limit", () => {
    const b = body(78);
    expect(costOf("tp", 60, 61, b)).toBeLessThan(costOf("tp", 85, 86, b));
    expect(costOf("tp", 60, 80, b)).toBe(costOf("tp", 60, 70, b) + costOf("tp", 70, 80, b));
    const max = maxOf("tp", b);
    expect(costOf("tp", max, max + 5, b)).toBe(0);
    expect(costOf("tp", max - 1, max, b)).toBeGreaterThan(costOf("tp", max - 9, max - 8, b));
  });

  it("lifts the floor of tied attributes for nothing", () => {
    const b = body(76);
    const plain: Build = tidy({ pos: "PG", body: b, ceil: {} });
    expect(spentOf(plain)).toBe(0);
    const shooter: Build = tidy({ pos: "PG", body: b, ceil: { tp: floorOf("tp", b, "PG") + 20 } });
    const fl = floorsOf(shooter);
    expect(fl["mid"]).toBe(floorOf("mid", b, "PG") + 10);
    expect(shooter.ceil["mid"]).toBe(fl["mid"]);
    expect(spentOf(shooter)).toBe(costOf("tp", floorOf("tp", b, "PG"), floorOf("tp", b, "PG") + 20, b));
    for (const l of LINKS) expect(l.ratio).toBeGreaterThan(0);
  });

  it("names the build from where the points went", () => {
    const b = body(76);
    const t = TABLES.PG;
    expect(t.archetype(tidy({ pos: "PG", body: b, ceil: {} })).name).toBe("Blank Slate");
    const hi = (ks: string[]) => tidy({ pos: "PG", body: b, ceil: Object.fromEntries(ks.map((k) => [k, 99])) });
    expect(t.archetype(hi(["tp", "mid"])).name).toBe("Sharpshooter");
    expect(t.archetype(hi(["hnd", "pac", "vsn"])).name).toBe("Floor General");
    expect(t.archetype(hi(["tp", "mid", "pdf", "stl"])).name).toBe("3-and-D Guard");
    expect(TABLES.C.archetype(tidy({ pos: "C", body: body(84), ceil: { idf: 99, blk: 99, orb: 99, drb: 99 } })).name).toBe("Paint Anchor");
  });

  it("has six starter builds a position: legal, all the pool, different names, the same overall", () => {
    for (const pos of CAREER_POSITIONS.nba) {
      const t = TABLES[pos];
      expect(t.starters.length).toBe(6);
      expect(new Set(t.starters.map((s) => s.name)).size).toBe(6);
      for (const s of t.starters) {
        const b = s.build;
        expect(b.body.ht).toBeGreaterThanOrEqual(t.height[0]);
        expect(b.body.ht).toBeLessThanOrEqual(t.height[1]);
        expect(b.body.wt).toBeGreaterThanOrEqual(t.weight(b.body.ht)[0]);
        expect(b.body.wt).toBeLessThanOrEqual(t.weight(b.body.ht)[1]);
        expect(tidy(b).ceil).toEqual(b.ceil);
        const used = spentOf(b);
        expect(used).toBeLessThanOrEqual(POOL);
        expect(used).toBeGreaterThan(POOL - 6);
        // No archetype more than 2 away from the others at its position (PLAN.md).
        expect(Math.abs(t.overall(b.ceil) - STARTER_OVERALL)).toBeLessThanOrEqual(1);
        expect(t.like(b).length).toBe(3);
        expect(s.note.length).toBeGreaterThan(10);
      }
    }
  });

  it("keeps the saved starter builds in step with their recipes", () => {
    // One position is enough to catch a stale file (each takes about a second to work out).
    const fresh = freshStarters("SF");
    expect(TABLES.SF.starters.map((s) => s.build.ceil)).toEqual(fresh.map((b) => b.ceil));
  }, 30_000);

  it("starts a high school senior at 50 to 62 and a 26-year-old at his ceilings", () => {
    for (const pos of CAREER_POSITIONS.nba) {
      const t = TABLES[pos];
      for (const s of t.starters) {
        const hs = t.start(s.build, 18);
        const o = t.overall(hs);
        expect(o).toBeGreaterThanOrEqual(50);
        expect(o).toBeLessThanOrEqual(62);
        for (const k of HOOPS_ATTRS) expect(hs[k]).toBeLessThanOrEqual(s.build.ceil[k]!);
        expect(hs[FEEL]).toBeLessThan(55);
        const pro = t.start(s.build, 26);
        for (const k of HOOPS_ATTRS) expect(pro[k]).toBe(s.build.ceil[k]);
      }
    }
  });

  it("folds the 22 into the league's 14 on the same scale", () => {
    const flat = Object.fromEntries(HOOPS_ATTRS.map((k) => [k, 80]));
    const a = to14({ ...flat, [FEEL]: 80 });
    for (const v of Object.values(a)) expect(v).toBe(80);
    expect(overall22({ ...flat, [FEEL]: 80 }, "SF")).toBe(88);
    // The best build a body can make stays under 99: that takes breakthroughs.
    for (const pos of CAREER_POSITIONS.nba) {
      const [lo, hi] = HEIGHT[pos];
      const b = allocate(pos, { note: "", ht: Math.round((lo + hi) / 2), wt: 0, arm: 4, core: {}, cap: 1 });
      expect(TABLES[pos].overall(b.ceil)).toBeLessThanOrEqual(96);
      expect(TABLES[pos].overall(b.ceil)).toBeGreaterThanOrEqual(93);
    }
  });
});
