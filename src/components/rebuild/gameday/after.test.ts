import { describe, expect, it } from "vitest";
import { type Ending, type Fellow, giveWay, plans, toneOf } from "./after";

const ROLES = ["QB", "RB", "WR1", "WR2", "SLOT", "TE", "OL0", "OL1", "OL2", "OL3", "OL4"];
const DEF = ["DL1", "DL2", "DL3", "DL4", "LB1", "LB2", "LB3", "CB1", "CB2", "S1", "S2"];
const men = (down: string[] = []): Fellow[] => [
  ...ROLES.map((role, i) => ({ id: `o${i}`, side: "o" as const, role, seed: 100 + i * 37, x: 8 + i * 3.6, y: (i % 4) * 3, down: down.includes(`o${i}`) })),
  ...DEF.map((role, i) => ({ id: `d${i}`, side: "d" as const, role, seed: 900 + i * 53, x: 7 + i * 3.7, y: 2 + (i % 5) * 3, down: down.includes(`d${i}`) })),
];
const home = (id: string) => ({ x: 26 + Number(id.slice(1)) * 0.4, y: id[0] === "o" ? -7 : 6, lx: 26, ly: 0 });
const ENDS: Record<string, Ending> = {
  gain: { kind: "run", yards: 14, toGo: 10, td: null, made: "o1", hurt: "o1", n: 5 },
  stop: { kind: "run", yards: 0, toGo: 10, td: null, made: "d4", hurt: "o1", n: 6 },
  drop: { kind: "inc", yards: 0, toGo: 10, td: null, made: null, hurt: "o2", n: 7 },
  pick: { kind: "int", yards: 0, toGo: 10, td: null, made: "d7", hurt: "o2", n: 8 },
  score: { kind: "pass", yards: 30, toGo: 10, td: "o", made: "o3", hurt: "o3", n: 9 },
};

describe("life after the whistle", () => {
  it("gives everybody somewhere to go at once, at a pace a man walks or jogs, and home in the end", () => {
    for (const e of Object.values(ENDS)) {
      const all = men(["o1", "d4"]);
      const p = plans(all, e, home);
      expect(p.size).toBe(22);
      for (const m of all) {
        const legs = p.get(m.id)!;
        expect(legs.length).toBeGreaterThan(0);
        for (const l of legs) expect(l.pace >= 1 && l.pace <= 5).toBe(true);
        expect(legs[legs.length - 1]).toMatchObject(home(m.id));
      }
    }
  });
  it("is the same every time, and not the same from one play to the next", () => {
    const say = (e: Ending) => JSON.stringify([...plans(men(), e, home)]);
    expect(say(ENDS["gain"]!)).toBe(say(ENDS["gain"]!));
    expect(say(ENDS["gain"]!)).not.toBe(say({ ...ENDS["gain"]!, n: 77 }));
  });
  it("fits how it went, for both sides", () => {
    expect([toneOf("o", ENDS["gain"]!), toneOf("d", ENDS["gain"]!)]).toEqual(["glad", "sad"]);
    expect([toneOf("o", ENDS["stop"]!), toneOf("d", ENDS["stop"]!)]).toEqual(["sad", "glad"]);
    expect([toneOf("o", ENDS["pick"]!), toneOf("d", ENDS["pick"]!)]).toEqual(["sad", "glad"]);
    expect([toneOf("o", ENDS["drop"]!), toneOf("d", ENDS["drop"]!)]).toEqual(["sad", "flat"]);
    expect([toneOf("o", ENDS["score"]!), toneOf("d", ENDS["score"]!)]).toEqual(["glad", "sad"]);
  });
  it("has a hand for a man on the grass, and nobody does what the man beside him does", () => {
    for (let n = 0; n < 60; n++) {
      const all = men(["o1"]);
      const p = plans(all, { ...ENDS["stop"]!, n }, home);
      expect([...p.values()].some((l) => l[0]!.there === "clLowFive")).toBe(true);
      const on = all.flatMap((m) => { const w = p.get(m.id)![0]!.way; return w && m.role !== "QB" ? [{ m, w }] : []; });
      for (const a of on) for (const b of on) if (a.m.id < b.m.id && a.w === b.w) expect(Math.hypot(a.m.x - b.m.x, a.m.y - b.m.y)).toBeGreaterThanOrEqual(8);
    }
  });
  it("lets nobody walk through anybody", () => {
    // Two men straight at each other, and one past a man on the ground.
    const go = (b: { down: boolean; vx: number }) => {
      const a = { id: "a", x: 0, y: 0, vx: 2.5, vy: 0, down: false, fixed: false };
      const o = { id: "b", x: 6, y: 0.02, vx: b.vx, vy: 0, down: b.down, fixed: b.down };
      let near = 9;
      for (let i = 0; i < 300; i++) {
        const g = giveWay([a, o]);
        for (const m of [a, o]) { const [gx, gy] = g.get(m.id) ?? [0, 0]; m.x += (m.vx + gx) / 60; m.y += (m.vy + gy) / 60; }
        near = Math.min(near, Math.hypot(a.x - o.x, a.y - o.y));
      }
      return [near, a.x] as const;
    };
    const [met, past] = go({ down: false, vx: -2.5 });
    expect(met).toBeGreaterThan(0.6);
    expect(past).toBeGreaterThan(6);
    const [over, on] = go({ down: true, vx: 0 });
    expect(over).toBeGreaterThan(0.7);
    expect(on).toBeGreaterThan(7);
  });
});
