import { describe, expect, it } from "vitest";
import pack from "@/components/rebuild/athlete/packs/nba-street";
import feel from "@/components/rebuild/athlete/packs/nba-feel";
import { EARNED, pickFinish } from "./finishes";
import { Check, checkOf, CHECKS, showOf, showsOff, standAcross, talkOf, WalkOff, type Off } from "./street";

const six = (): Off[] => [
  { x: -12, z: 20, won: true }, { x: 6, z: 8, won: true }, { x: 15, z: 24, won: true },
  { x: -9, z: 18, won: false }, { x: 3, z: 6, won: false }, { x: 13, z: 21, won: false },
].map((m, i) => ({ ...m, tall: 6.4, free: true, id: `p${i}` }));

describe("the park's own moves", () => {
  it("shows off with every one of them, and never twice running", () => {
    const seen = new Set<string>();
    for (const id of ["a", "b", "c", "d", "e"]) {
      let last = "";
      for (let n = 0; n < 6000; n += 290) {
        const now = showOf(id, n);
        expect(now).not.toBe(last);
        seen.add((last = now));
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(pack.like).filter((k) => k.startsWith("o_")).sort());
  });
  it("talks only to a man near enough to hear it", () => {
    for (let n = 0; n < 200; n++) expect(talkOf("a", n, 12)).toBeNull();
    const said = new Set(Array.from({ length: 200 }, (_, n) => talkOf("a", n, 5)));
    expect([...said].map(String).sort()).toEqual(["e_shoo", "e_yap", "null"]);
  });
  it("brings the three who won together once, and walks everybody off without a jump", () => {
    const men = six(), stacked: number[] = [];
    let met = 99;
    const off = new WalkOff(men, 1.7, (i) => stacked.push(i));
    let was = men.map(() => [0, 0]);
    for (let f = 0; f < 60 * 10; f++) {
      const at = off.step(men, 1 / 60);
      at.forEach((d, i) => {
        expect(Math.hypot(d.x - was[i]![0]!, d.z - was[i]![1]!)).toBeLessThan(0.2);
        expect(Math.abs(men[i]!.x + d.x)).toBeLessThan(20.5);
      });
      if (stacked.length === 3 && met === 99) {
        met = f / 60;
        for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
          const gap = Math.hypot(men[a]!.x + at[a]!.x - men[b]!.x - at[b]!.x, men[a]!.z + at[a]!.z - men[b]!.z - at[b]!.z);
          expect(gap).toBeGreaterThan(4.6);
          expect(gap).toBeLessThan(6.6);
        }
      }
      was = at.map((d) => [d.x, d.z]);
    }
    expect(stacked.sort()).toEqual([0, 1, 2]);
    expect(met).toBeLessThan(4);
    expect(new Set(off.step(men, 0).map((d, i) => (men[i]!.won ? /strut|arms/ : /gutted|hands/).test(d.gait)))).toEqual(new Set([true]));
  });
  it("doesn't put hands in with a man who never gets there", () => {
    const men = six(), stacked: number[] = [];
    men[1]!.x = 400;
    const off = new WalkOff(men, 1.7, (i) => stacked.push(i));
    for (let f = 0; f < 60 * 12; f++) off.step(men, 1 / 60);
    expect(stacked).toEqual([]);
  });
});
describe("showing off", () => {
  it("starts when he is left alone with it, and stops for a man who really comes", () => {
    expect(showsOff(20, 6, false)).toBe(false);
    expect(showsOff(60, 3.4, false)).toBe(true);
    expect(showsOff(60, 2.9, false)).toBe(false);
    expect(showsOff(60, 2.9, true)).toBe(true);
    expect(showsOff(60, 2.2, true)).toBe(false);
    expect(showsOff(0, 9, true)).toBe(false);
  });
});
describe("the check up top", () => {
  const a = [[-0.4, 3, 0], [0.4, 3, 0]] as const, b = [[0.4, 3.2, 3], [-0.4, 3.2, 3]] as const, R = 0.39;
  for (const id of Object.keys(CHECKS))
    it(`${id}: the ball is in a hand or on its way, and never jumps`, () => {
      const c = new Check(0, 3, id, 84);
      let was = c.ball(a, b, R);
      let who = "";
      let low = 9;
      while (!c.over) {
        c.on(1 / 60);
        const at = c.ball(a, b, R);
        expect(Math.hypot(at[0] - was[0], at[1] - was[1], at[2] - was[2])).toBeLessThan(1);
        low = Math.min(low, at[1]);
        if (c.who !== who.slice(-1) && c.who) who += c.who;
        was = at;
      }
      // (The nod: it never leaves him.)
      expect(who).toBe(id === "nod" ? "a" : "aba");
      expect(low < 0.6).toBe(CHECKS[id]!.how === "bounce");
    });
  it("takes its time over a hand-over between two who stand far apart, in half a second too", () => {
    const wide = b.map(([x, y]) => [x, y, 4.6] as const) as unknown as typeof b;
    const c = new Check(0, 3, "firm", 30);
    let was = c.ball(a, wide, R);
    while (!c.over) {
      c.on(1 / 60);
      const at = c.ball(a, wide, R);
      expect(Math.hypot(at[0] - was[0], at[1] - was[1], at[2] - was[2])).toBeLessThan(1.45);
      was = at;
    }
  });
  it("throws it to him from further off, over the whole time there is, and it is there before he gives it away", () => {
    const c = new Check(0, 3, "firm", 84, [9, 0.4, 6]);
    let was = [9, 0.4, 6];
    while (c.f < 7.5) {
      c.on(1 / 60);
      const at = c.ball(a, b, R);
      expect(Math.hypot(at[0] - was[0]!, at[1] - was[1]!, at[2] - was[2]!)).toBeLessThan(1.3);
      was = [...at];
    }
    expect(Math.hypot(was[0]!, was[1]! - 3, was[2]!)).toBeLessThan(0.6);
  });
  const far = b, near = [[0.4, 3.1, 0.7], [-0.4, 3.1, 0.7]] as const;
  it("tapped, it is his and over in ten steps, wherever it was, and the ball never jumps", () => {
    for (const id of Object.keys(CHECKS)) for (let at = 1; at < 47; at += 3) {
      const c = new Check(0, 3, id, 48);
      // (Hand to hand their hands meet; these two stand further apart.)
      const b = CHECKS[id]!.how === "hand" ? near : far;
      let was = c.ball(a, b, R), k = 0;
      for (; k < at; k++) c.on(1 / 60), (was = c.ball(a, b, R));
      if (c.over) continue;
      c.hurry(10);
      for (k = 0; k < 10; k++) {
        c.on(1 / 60);
        const now = c.ball(a, b, R);
        expect(Math.hypot(now[0] - was[0], now[1] - was[1], now[2] - was[2])).toBeLessThan(CHECKS[id]!.how === "hand" ? 0.5 : 1.9);
        was = now;
      }
      expect(c.over).toBe(true);
      expect(c.who).toBe("a");
    }
  });
  it("behind his back only for one who leads, and in a hurry only the calm ones", () => {
    const seen = (T: number, leads: boolean) => new Set(Array.from({ length: 60 }, (_, n) => checkOf(n * 131, "", T, leads)));
    expect(seen(84, false).has("flip")).toBe(false);
    expect(seen(84, true).has("flip")).toBe(true);
    expect([...seen(48, true)].sort()).toEqual(["bounce", "firm", "nod"]);
    // (Tapped on the way up there: twice running, too, it stays with him.)
    expect(checkOf(5, "nod", 10)).toBe("nod");
  });
  it("is never the same twice running, and has them all", () => {
    let last = "";
    const seen = new Set<string>();
    for (let n = 0; n < 4000; n += 131) {
      const now = checkOf(n, last);
      expect(now).not.toBe(last);
      seen.add((last = now));
    }
    expect(seen.size).toBe(Object.keys(CHECKS).length);
  });
  it("has both halves drawn", () => {
    for (const id of Object.keys(CHECKS)) for (const w of ["a", "b"]) expect([...Object.keys(pack.like), ...Object.keys(feel.like)]).toContain(`k_${id}_${w}`);
  });
});
it("stands the two of the check across the picture, the right way apart and not far from their spots", () => {
  for (const way of [1, -1] as const) {
    const [p, q] = [[0, 30], [0, 24]] as const;
    const [a, b] = standAcross(p, q, 5.1, way);
    const [dx, dz] = [q[0] + b[0] - p[0] - a[0], q[1] + b[1] - p[1] - a[1]];
    expect(Math.hypot(dx, dz)).toBeCloseTo(5.1);
    expect(Math.abs(dx)).toBeGreaterThan(4);
    for (const o of [a, b]) expect(Math.hypot(...o)).toBeLessThan(2.8);
  }
});
describe("what only a man on fire does", () => {
  const p = { id: "a", ht: 79, wt: 210, a: { ins: 80, mid: 70, tp: 70, ft: 70, hnd: 70, pas: 70, orb: 60, drb: 60, idf: 60, pdf: 60, stl: 60, blk: 60, ath: 85, iq: 70 }, td: {} } as never;
  const s = { kind: "dunk", n: 900, wide: 10, right: true, oop: false, put: false, quick: false, fast: false, move: null } as const;
  it("slams one off the glass from behind his head, and a lob from a teammate as before", () => {
    const up = (x: object) => pickFinish(p, { ...s, oop: true, from: 4, ...x } as never, true, "", [], true).id;
    expect(up({ fire: true, glass: true })).toBe("d_nape");
    for (const x of EARNED) for (let n = 0; n < 200; n++) expect([up({ n, fire: true }), up({ n, glass: true })]).not.toContain(x.id);
  });
  it("is picked on fire from far enough, and never otherwise", () => {
    expect(pickFinish(p, { ...s, fire: true, from: 15 } as never, true, "", [], true).id).toBe("d_line");
    expect(pickFinish(p, { ...s, fire: true, from: 9 } as never, true, "", [], true).id).toBe("d_wild");
    for (let n = 0; n < 400; n++) {
      const ids = [{ fire: false, from: 15 }, { fire: true, from: 3 }, {}].map((x) => pickFinish(p, { ...s, ...x, n } as never, true, "", [], true).id);
      for (const x of EARNED) expect(ids).not.toContain(x.id);
      expect(pickFinish(p, { ...s, n, fire: true, from: 15 } as never, true, "", [], false).id).not.toBe("d_line");
    }
  });
});
