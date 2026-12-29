import { describe, expect, it, vi } from "vitest";
vi.mock("../athlete/football-set", async (o) => ({ ...(await o<object>()), arcadeFootball: () => true }));
vi.mock("../athlete/packs", async (o) => ({ ...(await o<object>()), ready: (x: string) => x }));
import { ARCADE, STRIDE } from "../athlete/football-arcade-data";
import { strideOf } from "../athlete/football-set";
import { likeOf } from "../athlete/packs";
import { PACKS } from "../athlete/packs/index";
import { beatenMove, lockMove, runBlock, rushMove } from "./football-moves";
import { blockers, kickOf, kickWait, runKind, runOf, stance3, type RunKind } from "./football-moves3";

const man = (i: number) => ({ seed: 1000 + i * 7919, wt: 180 + (i % 8) * 20, agi: 60 + (i % 5) * 8, pow: 60 + (i % 6) * 6 });
const known = (id: string) => id in ARCADE || Object.entries(PACKS).some(([p, x]) => p.startsWith("nfl") && id in x.like);
const at = { wide: 2, deep: 1, under: false, left: true, goal: 50 };

describe("how they line up", () => {
  it("is always a stance there is, and every one of the pack's turns up", () => {
    const seen = new Set<string>();
    for (let n = 0; n < 400; n++)
      for (const [role, side, o] of [["OL0", "o", {}], ["OL1", "o", {}], ["OL3", "o", {}], ["OL4", "o", {}], ["QB", "o", { deep: 5 }], ["TE", "o", { wide: 5 }], ["RB", "o", { deep: 6 }], ["WR1", "o", { wide: 18 }], ["WR2", "o", { wide: 20 }], ["WR3", "o", { wide: 12 }], ["DL1", "d", {}], ["DL2", "d", {}], ["DL0", "d", { wide: 4.5 }], ["DL3", "d", { goal: 2 }], ["LB1", "d", { deep: 4.5 }], ["LB2", "d", { deep: 1 }], ["CB1", "d", { deep: 2 }], ["CB2", "d", { deep: 6 }], ["S1", "d", { deep: 12 }]] as const) {
        const s = stance3(role, side, man(n % 13), n * 7, { ...at, ...o });
        expect(s && known(s.id), `${role} ${s?.id}`).toBe(true);
        seen.add(s!.id);
      }
    expect(Object.keys(PACKS["nfl-stances"].like).filter((x) => !seen.has(x))).toEqual([]);
  });
  it("goes by who he is when a formation or a front gives him another man's job", () => {
    for (let n = 0; n < 200; n++) {
      const of = (role: string, side: "o" | "d", o: object) => stance3(role, side, man(n % 13), n * 7, { ...at, ...o })!.id;
      expect(["stEdge", "stDlUp"]).toContain(of("CB3", "d", { pos: "EDGE", wide: 6, deep: 1 }));
      expect(of("CB3", "d", { pos: "LB", deep: 4.5 })).toMatch(/^stLb/);
      expect(["stTe", "stOl3"]).toContain(of("SLOT", "o", { pos: "RB", wide: 0.5, deep: 4 }));
      expect(["stTe", "stOl3"]).toContain(of("SLOT", "o", { pos: "TE", wide: 5, deep: 1 }));
      expect(of("CB3", "d", { pos: "CB", deep: 6 })).toMatch(/^st(Db|Safety)/);
    }
  });
  it("never has two linemen side by side alike", () => {
    for (let n = 0; n < 300; n++) {
      const o = [0, 1, 3, 4].map((i) => stance3(`OL${i}`, "o", man(i), n, at)!.id);
      expect(new Set(o).size).toBe(4);
      const d = [0, 1, 2, 3].map((i) => stance3(`DL${i}`, "d", man(i), n, at)!.id);
      expect(d.every((x, i) => !i || x !== d[i - 1])).toBe(true);
    }
  });
});

describe("how a runner runs", () => {
  it("covers the same ground as the stride it stands in for, whatever it is", () => {
    for (const kind of ["crowd", "patient", "open", "away", "home", "line", "tired"] as RunKind[])
      for (let i = 0; i < 40; i++)
        for (const heavy of [false, true])
          for (const [gait, id] of Object.entries(runOf(kind, man(i), heavy, i * 31))) {
            expect(known(id), id).toBe(true);
            expect(id === gait || likeOf(id, "nfl") === gait, `${id} for ${gait}`).toBe(true);
            expect(strideOf(id)).toBe(STRIDE[gait as keyof typeof STRIDE]);
          }
  });
  it("doesn't change its mind over a yard", () => {
    const n = { near: 6.2, past: 12, goal: 60, line: 20, heavy: false, long: 2 };
    const a = runKind(n);
    expect(a).toBe("away");
    expect(runKind({ ...n, near: 5 }, a)).toBe("away");
    expect(runKind({ ...n, near: 1.5 }, a)).toBe("crowd");
  });
});

describe("kicks", () => {
  it("fits the distance, and is always a move there is", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      expect(kickOf(55, man(i % 9), i)).toBe("kkLong");
      expect(kickOf(22, man(i % 9), i)).toBe("kkChip");
      for (const x of [kickOf(null, man(i % 9), i), kickOf(37, man(i % 9), i), kickWait("kkReady", man(i % 9), i), kickWait("kkHold", man(i % 9), i)]) seen.add(x);
      expect(blockers(i)).toHaveLength(2);
    }
    expect([...seen].filter((x) => !known(x))).toEqual([]);
    expect(["kkPuntHang", "kkAim", "kkSpot"].every((x) => seen.has(x))).toBe(true);
    expect(kickWait("kkPReady", man(1), 1)).toBe("kkPReady");
  });
});

describe("the fight up front", () => {
  it("uses every one of the pack's, and knows a run block from a pass set", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1500; i++) {
      const m = man(i % 41);
      const [r, p, d] = [lockMove(true, true, m, i * 7), lockMove(true, false, m, i * 7), lockMove(false, false, m, i * 7)];
      expect(runBlock(r), r).toBe(true);
      expect(runBlock(p), p).toBe(false);
      const by = rushMove(m, i * 7, undefined, undefined);
      for (const id of [r, p, d, by, beatenMove(m, i * 7, by)]) {
        expect(known(id), id).toBe(true);
        seen.add(id);
      }
    }
    expect(Object.keys(PACKS["nfl-line"].like).filter((x) => !seen.has(x))).toEqual([]);
  });
});
