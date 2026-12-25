import { describe, expect, it } from "vitest";
import { BASKETBALL, fit, FOOTBALL, footballSkills, hoopSkills } from "./fit";
import { choose, type Choice, type Man } from "./football-moves";
import { dribbleOf } from "../nba/gameday/handle";
import { oneOf } from "../nba/gameday/acts2";
import { pickFinish, type Scene } from "../nba/gameday/finishes";

const man = (a: Record<string, number>, perks?: Record<string, number>, star?: string): Man => ({ seed: 41, wt: 210, agi: 70, pow: 70, sk: footballSkills(a, perks, star) });
const share = (of: () => string[], good: (m: string) => boolean) => {
  const l = of();
  return l.filter(good).length / l.length;
};
const run = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i));
const JUKES: Choice[] = ["juke1", "juke3", "juke4", "juke7", "juke8", "juke9", "juke10"].map((m) => [m, 1] as const);
const showy = (t: ReadonlyMap<string, readonly [string, number]>) => (m: string) => (t.get(m)?.[1] ?? 0) >= 0.5;

describe("moves that fit the man", () => {
  it("leaves everybody alone who isn't asked about", () => {
    expect(fit(undefined, footballSkills({ elu: 99 }))).toBe(1);
    expect(fit(["juke", 1], undefined)).toBe(1);
    const plain: Man = { seed: 41, wt: 210, agi: 70, pow: 70 };
    for (let i = 0; i < 200; i++) expect(choose(JUKES, plain, i, "juke1")).toBe(choose(JUKES, 41, i, "juke1"));
  });
  it("gives the shifty the show and the rest the plain ones", () => {
    const of = (m: Man) => share(() => run(400, (i) => choose(JUKES, m, i)), showy(FOOTBALL));
    const [low, mid, high] = [of(man({ elu: 62, agi: 64 })), of(man({ elu: 78, agi: 78 })), of(man({ elu: 95, agi: 94 }))];
    expect(low).toBeLessThan(mid - 0.12);
    expect(high).toBeGreaterThan(mid + 0.12);
    // A badge, or his own ability, brings out more of it.
    expect(of(man({ elu: 78, agi: 78 }, { juke: 0.085 }))).toBeGreaterThan(mid + 0.08);
    expect(of(man({ elu: 78, agi: 78 }, undefined, "ankle"))).toBeGreaterThan(mid + 0.04);
  });
  it("doesn't think a man bad at what he isn't rated in", () => {
    expect(footballSkills({}).of["route"]).toBe(0.5);
  });

  const hooper = (id: string, v: number, b?: Record<string, number>) => {
    const a = { ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, ath: v, stl: v, blk: v, pdf: v, idf: v, orb: v, drb: v, iq: v };
    const f = { cls: v, lay: v, dnk: v, pst: v, hnd: v, swb: v, pac: v, vsn: v, spd: v, acc: v, vrt: v, str: v, sta: v };
    return { p: { id, n: "A", j: "1", p: "SG", ht: 78, a, td: {}, ...(b ? { cx: { f, b } } : {}) } as never, f };
  };
  it("does the same in basketball: dribbles, blocks, dunks", () => {
    const [lo, hi] = [hooper("x", 50), hooper("x", 92)];
    const [ls, hs] = [hoopSkills(lo.p, lo.f), hoopSkills(hi.p, hi.f)];
    for (const [f, k] of [[(s: typeof ls) => run(400, (i) => dribbleOf("cross", true, "x", i, "", s)!), 0.25], [(s: typeof ls) => run(400, (i) => oneOf("block", "x", i, "", s)), 0.25]] as const)
      expect(share(() => f(hs), showy(BASKETBALL)) - share(() => f(ls), showy(BASKETBALL))).toBeGreaterThan(k);
    const s: Scene = { kind: "dunk", n: 0, wide: 20, right: true, oop: false, put: false, quick: false, fast: true, move: null };
    const dunks = (p: never) => run(400, (i) => pickFinish(p, { ...s, n: i }, true, "", [], true).id);
    expect(share(() => dunks(hi.p), showy(BASKETBALL))).toBeGreaterThan(share(() => dunks(lo.p), showy(BASKETBALL)) + 0.3);
    // A Career man's badge counts, and with the arcade off nothing here is asked.
    const [bare, worn] = [hooper("x", 74, {}), hooper("x", 74, { posterizer: 5 })];
    expect(share(() => dunks(worn.p), showy(BASKETBALL))).toBeGreaterThan(share(() => dunks(bare.p), showy(BASKETBALL)) + 0.05);
  });
  it("is the same on two phones", () => {
    const [a, b] = [hooper("x", 80), hooper("x", 80)];
    for (let i = 0; i < 100; i++) expect(dribbleOf("hesi", false, "x", i, "m_hop", hoopSkills(a.p, a.f))).toBe(dribbleOf("hesi", false, "x", i, "m_hop", hoopSkills(b.p, b.f)));
  });
});
