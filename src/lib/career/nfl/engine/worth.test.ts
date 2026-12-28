/** A player of the builder in which every build goes from 60 to 95: the defense minds him as what he is really worth. Everybody made before is minded as always. */
import { describe, expect, it } from "vitest";
import type { CareerPlayer, FootballPos } from "../../contract";
import { blankBuild } from "../../math";
import { openNorm, rolesOf, scratch, spendFor } from "../../open";
import { pieOf } from "../../pie";
import { CLEAN, CROWD, KEYED, SHADOWED, star } from "@/lib/rebuild/play/rated";
import { keenOf } from "./keen";
import { toPlayer } from "./me";
import { tables } from "./tables";
/* eslint-disable @typescript-eslint/no-explicit-any */
const made = (pos: FootballPos, role: number, base: boolean) => {
  const t = tables()[pos], b = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill[role % t.pies.sets.skill.length]!, t.pies.sets.body[0]!)), rolesOf(t)[role % rolesOf(t).length]!), now = t.start(b, 17), norm = openNorm(t, b.ceil);
  return { id: "me", first: "A", last: "B", num: "1", pos, sport: "nfl", age: 26, body: b.body, ceil: b.ceil, now: b.ceil, pie: b.pie, open: true, norm, ...(base ? { base: Math.min(openNorm(t, now), norm - 1) } : {}) } as unknown as CareerPlayer;
};
describe("what the defense minds", () => {
  it("a finished one of the new builder is a 95 to look at and an 87 to stop, whatever his points went into", () => {
    for (const pos of ["RB", "WR", "TE"] as const) for (const role of [0, 3, 7]) {
      const p = toPlayer(made(pos, role, true)) as any;
      expect(p.ovr).toBe(95);
      expect(Math.round(p.worth)).toBe(87);
      const as95 = { ...p, worth: undefined };
      expect(KEYED(p)).toBeLessThan(KEYED(as95));
      expect(CROWD.quick(p)).toBeLessThan(CROWD.quick(as95));
      expect(SHADOWED.tight(p)).toBeLessThan(SHADOWED.tight(as95));
    }
  });
  it("nobody made before is touched", () => {
    const p = toPlayer(made("WR", 1, false)) as any;
    expect("worth" in p).toBe(false);
    expect(CLEAN(p)).toBe(0);
    expect(star(p)).toBeGreaterThan(0);
    const runs = Array.from({ length: 10 }, () => ({ result: { kind: "run", target: "me", yards: 6, td: false } })) as any;
    expect(keenOf("RB", "me", runs, 95)).toBeGreaterThan(keenOf("RB", "me", runs, 95, true));
    expect(keenOf("WR", "me", runs, 95)).toBe(keenOf("WR", "me", runs, 95, true));
  });
});
