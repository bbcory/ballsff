import { describe, expect, it } from "vitest";

import * as mod from "../../src/lib/post-agent-videos/odd-one-out";
import { built, contract } from "./check";
import { input } from "./fixture";

describe("odd-one-out", () => {
  contract(mod);
  it("the odd player's stat is the different one", () => {
    for (const s of [1, 2, 3, 4]) {
      const r = mod.build(input(s));
      if ("fail" in r) continue;
      for (const rd of (r.data as { rounds: Array<{ odd: number; players: Array<{ stat: string }> }> }).rounds) {
        expect(rd.players).toHaveLength(4);
        expect(rd.odd).toBeGreaterThanOrEqual(0);
        expect(rd.odd).toBeLessThan(4);
      }
      expect(r.forbid?.length).toBeGreaterThan(0);
    }
  });
  it("a man who went to two schools is never the odd one against one of them (Jan 2, 2027)", () => {
    let seen = 0;
    for (let s = 1; s <= 60; s++) {
      const i = input(s), bios = i.extra!.bios!;
      // Everybody from State, half of them by way of Tech; and a few who only ever were at Tech.
      Object.keys(bios).forEach((id, n) => { bios[id] = { ...bios[id]!, college: n % 3 === 0 ? "State" : n % 3 === 1 ? "State; Tech" : n % 2 ? "Tech; State" : "Tech" }; });
      const r = mod.build(i);
      if ("fail" in r) continue;
      for (const rd of (r.facts["rounds"] as Array<{ category: string; odd: string; players: Array<{ name: string; stat: string }> }>).filter((x) => x.category === "college")) {
        const group = rd.players.find((p) => p.name !== rd.odd)!.stat, odd = i.pool.players.filter((p) => p.name === rd.odd);
        expect(odd.some((p) => !bios[p.id]!.college.split("; ").includes(group))).toBe(true);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(5);
  });
});
