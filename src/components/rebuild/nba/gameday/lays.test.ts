import { describe, expect, it } from "vitest";
import pack from "@/components/rebuild/athlete/packs/nba-layups";
import { BASKETBALL } from "../../gameday/fit";
import { pickFinish, skillsOf } from "./finishes";

const man = (lay: number, ht: number, id: string) => ({ id, ht, wt: 200, n: "x", a: { ins: lay, mid: 70, tp: 70, ft: 70, hnd: lay, pas: 70, orb: 60, drb: 60, idf: 60, pdf: 60, stl: 60, blk: 60, ath: 74, iq: 70 }, td: {} }) as never;
/** What share of his lay-ups are plain, good, and only the best's. */
function mix(lay: number, ht = 77) {
  const c = [0, 0, 0], ids = new Map<string, number>();
  let n = 0;
  for (let m = 0; m < 40; m++) {
    let last: string[] = [];
    for (let k = 0; k < 40; k++, n++) {
      const f = pickFinish(man(lay, ht, `m${m}`), { kind: "layup", n: m * 1000 + k * 37, wide: (k * 13) % 70, right: k % 2 === 0, oop: false, put: k % 9 === 0, quick: k % 5 === 0, fast: k % 6 === 0, move: null, foot: undefined } as never, true, "", last, true);
      const show = BASKETBALL.get(f.id)![1];
      c[show <= -0.4 ? 0 : show >= 0.6 ? 2 : 1]!++;
      ids.set(f.id, (ids.get(f.id) ?? 0) + 1);
      last = [f.id, ...last].slice(0, 5);
    }
  }
  return { plain: c[0]! / n, best: c[2]! / n, ids };
}
describe("lay-ups by how good a finisher he is", () => {
  it("tells a good one from a poor one", () => {
    const [poor, ok, good] = [mix(45), mix(66), mix(92)];
    expect(skillsOf(man(92, 77, "a")).of["layup"]).toBeGreaterThan(0.8);
    expect(poor.plain).toBeGreaterThan(0.55);
    expect(poor.best).toBeLessThan(0.05);
    expect(good.best).toBeGreaterThan(0.6);
    expect(good.plain).toBeLessThan(0.12);
    expect(ok.best).toBeGreaterThan(poor.best);
    expect(ok.best).toBeLessThan(good.best);
  });
  it("leaves nobody with one lay-up for all of it", () => {
    for (const lay of [45, 66, 92]) for (const ht of [73, 78, 84]) expect(Math.max(...mix(lay, ht).ids.values()) / 1600).toBeLessThan(0.34);
  });
  it("uses every one of the pack somewhere", () => {
    const seen = new Set([45, 66, 80, 92].flatMap((l) => [73, 78, 84].flatMap((h) => [...mix(l, h).ids.keys()])));
    // (The ones with steps in them come by the steps: below.)
    for (const id of Object.keys(pack.like).filter((x) => !/[23]$/.test(x) && x !== "l_360")) expect(seen).toContain(id);
  });
  it("under a tall man the one in under his arm takes turns with the others; with nobody tall there it never comes", () => {
    for (const [foot, theirs, under] of [["euro", ["l_euro2", "l_euro3"], "l_hide2"], ["hop", ["l_hop2", "l_hop3"], "l_hide3"]] as const)
      for (const tall of [true, false]) {
        const got: string[] = [];
        for (let n = 0; n < 60; n++) got.unshift(pickFinish(man(75, 75, "me"), { kind: "layup", n: n * 97, wide: 20, right: true, oop: false, put: false, quick: false, fast: false, move: null, foot, tall, alone: true } as never, true, "", got.slice(0, 4), true).id);
        expect([...new Set(got)].sort()).toEqual([...theirs, ...(tall ? [under] : [])].sort());
        expect(got.some((x, i) => x === got[i + 1])).toBe(false);
        expect(got.filter((x) => x === under).length).toBe(tall ? 30 : 0);
      }
  });
});
describe("the sidearm one, under a tall man", () => {
  const picks = (under: boolean, arcade = true) => {
    let last = "", twice = 0, n = 0;
    for (let k = 0; k < 2000; k++) {
      const f = pickFinish(man(70, 75, "a"), { kind: "layup", n: k * 37, wide: 30, right: true, oop: false, put: false, quick: false, fast: false, move: null, under }, true, "", [last], arcade);
      if ((f.id as string) === "l_sling") (n++, (last as string) === "l_sling" && twice++);
      last = f.id;
    }
    return { share: n / 2000, twice };
  };
  it("is about one in four with somebody there, and never twice running", () => {
    const u = picks(true);
    expect(u.share).toBeGreaterThan(0.15);
    expect(u.share).toBeLessThan(0.3);
    expect(u.twice).toBe(0);
  });
  it("is left as it was in an open lane, and with the arcade off", () => {
    expect(picks(false).share).toBeLessThan(0.1);
    expect(picks(true, false).share).toBe(0);
  });
});

describe("the steps have two endings, with nobody tall over him", () => {
  const run = (foot: "euro" | "hop" | "spin", alone: boolean, arcade = true) => {
    let last = "", twice = 0;
    const seen = new Set<string>();
    for (let k = 0; k < 200; k++) {
      const f = pickFinish(man(70, 75, "a"), { kind: "layup", n: k * 37, wide: 30, right: true, oop: false, put: false, quick: false, fast: false, move: null, foot, alone }, true, "", [last], arcade);
      if ((f.id as string) === last) twice++;
      seen.add((last = f.id));
    }
    return { seen: [...seen].sort(), twice };
  };
  it("takes turns between the two, offline", () => {
    for (const foot of ["euro", "hop", "spin"] as const) {
      expect(run(foot, true).seen).toHaveLength(2);
      expect(run(foot, true).twice).toBe(0);
    }
  });
  it("is left with its one online, and as it was with the arcade off", () => {
    expect(run("euro", false).seen).toEqual(["l_euro2"]);
    expect(run("spin", true, false).seen).toEqual(["l_spin"]);
  });
});
