/** A player of the builder in which every build goes from 60 to 95: the defense minds him as what he is really worth. Everybody made before is minded as always. */
import { afterEach, describe, expect, it } from "vitest";
import type { CareerPlayer, FootballPos } from "../../contract";
import { blankBuild } from "../../math";
import { openNorm, rolesOf, scratch, spendFor } from "../../open";
import { pieOf } from "../../pie";
import { CLEAN, COVER, craft, CROWD, KEYED, ratedAt, SHADOWED, shy, star } from "@/lib/rebuild/play/rated";
import { keenOf, keepOf, throwsOf } from "./keen";
import { MINDED, toPlayer } from "./me";
import { tables } from "./tables";
/* eslint-disable @typescript-eslint/no-explicit-any */
const made = (pos: FootballPos, role: number, base: boolean) => {
  const t = tables()[pos], b = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill[role % t.pies.sets.skill.length]!, t.pies.sets.body[0]!)), rolesOf(t)[role % rolesOf(t).length]!), now = t.start(b, 17), norm = openNorm(t, b.ceil);
  return { id: "me", first: "A", last: "B", num: "1", pos, sport: "nfl", age: 26, body: b.body, ceil: b.ceil, now: b.ceil, pie: b.pie, open: true, norm, ...(base ? { base: Math.min(openNorm(t, now), norm - 1) } : {}) } as unknown as CareerPlayer;
};
const kept = MINDED.honest;
afterEach(() => void (MINDED.honest = kept));
describe("what the defense minds", () => {
  it("a finished one of the new builder is a 95 to look at and an 87 to stop (a back a 92), whatever his points went into", () => {
    MINDED.honest = true;
    for (const pos of ["RB", "WR", "TE"] as const) for (const role of [0, 3, 7]) {
      const p = toPlayer(made(pos, role, true)) as any;
      expect(p.ovr).toBe(95);
      expect(Math.round(p.worth)).toBe(pos === "RB" ? 92 : 87);
      const as95 = { ...p, worth: undefined };
      expect(KEYED(p)).toBeLessThan(KEYED(as95));
      expect(CROWD.quick(p)).toBeLessThan(CROWD.quick(as95));
      expect(SHADOWED.tight(p)).toBeLessThan(SHADOWED.tight(as95));
    }
  });
  it("the back's switch: off, he is an 87 like the others, and nobody else has it either way", () => {
    MINDED.honest = false;
    const was = (["RB", "WR", "CB"] as const).map((p) => Math.round((toPlayer(made(p, 0, true)) as any).worth));
    MINDED.honest = true;
    expect([was, (["RB", "WR", "CB"] as const).map((p) => Math.round((toPlayer(made(p, 0, true)) as any).worth))]).toEqual([[87, 87, 87], [92, 87, 87]]);
  });
  it("a back on his way is minded as he was up to 80, then a little more each point, and never as more than his card says", () => {
    MINDED.honest = true;
    const p = made("RB", 0, true) as any, t = tables().RB, lo = t.start({ ...p, ceil: p.ceil } as any, 17) as any;
    let last = 0, seen = 0;
    for (let i = 0; i <= 20; i++) {
      const now = Object.fromEntries(Object.entries(p.ceil as Record<string, number>).map(([k, v]) => [k, Math.round(lo[k] + (v - lo[k]) * (i / 20))]));
      const on = toPlayer({ ...p, now }) as any;
      MINDED.honest = false;
      const off = toPlayer({ ...p, now }) as any;
      MINDED.honest = true;
      if (on.ovr <= 80) (seen++, expect(on.worth).toBe(off.worth));
      else expect(on.worth).toBeGreaterThan(off.worth);
      expect(on.worth).toBeLessThanOrEqual(Math.max(60, on.ovr));
      expect(on.worth).toBeGreaterThanOrEqual(last);
      last = on.worth;
    }
    expect(seen).toBeGreaterThan(5);
  });
  it("a finished corner is felt, a first-day one is as he was, and one made before isn't rated at all", () => {
    const done = toPlayer(made("CB", 0, true)) as any, first = { ...done, grown: 0 }, old = toPlayer(made("CB", 0, false)) as any;
    expect(COVER.stays(done)).toBeGreaterThan(COVER.stays({ ...done, grown: 0.6 }) * 2);
    expect(shy(done)).toBeGreaterThan(0.5);
    expect([COVER.stays(first), COVER.swat(first), shy(first)]).toEqual([0, 0, 0]);
    expect([ratedAt("CB", done), ratedAt("CB", old), ratedAt("CB"), ratedAt("S", done)]).toEqual([true, false, false, false]);
    expect(shy(old)).toBe(0);
  });
  it("the more he already has today, the harder the next one; a beginner and everybody made before keep all of theirs", () => {
    const had = (n: number, kind: string, by = "me") => Array.from({ length: n }, () => ({ result: { kind, by } })) as any;
    for (const [pos, kind] of [["CB", "int"], ["EDGE", "sack"], ["LB", "sack"]] as const) {
      const at = [0, 1, 2, 3, 9].map((n) => keepOf(pos, "me", had(n, kind), 1));
      for (let i = 1; i < at.length; i++) expect(at[i]!).toBeLessThanOrEqual(at[i - 1]!);
      expect(at[1]!).toBeLessThan(at[0]!);
      expect(at.at(-1)!).toBeGreaterThan(0);
      expect(keepOf(pos, "me", had(3, kind, "him"), 1)).toBe(at[0]);
      expect([keepOf(pos, "me", had(3, kind), 0), keepOf(pos, "me", had(3, kind), undefined)]).toEqual([1, 1]);
    }
    expect(keepOf("WR", "me", had(3, "int"), 1)).toBe(1);
  });
  it("a passer with every throw and the arm at once has a little less of each on the field, no other build and nobody made before", () => {
    const t = tables().QB, roles = [...rolesOf(t).keys()];
    const all = { ths: 96, thm: 96, thd: 96, thp: 95 };
    expect(Math.min(...Object.values(throwsOf("QB", all, true)))).toBeGreaterThan(90);
    expect([throwsOf("QB", all, false), throwsOf("WR", all, true), throwsOf("QB", { ...all, thp: 91 }, true)]).toEqual([{}, {}, {}]);
    const less = roles.filter((r) => Object.keys(throwsOf("QB", made("QB", r, true).now, true)).length).map((r) => rolesOf(t)[r % rolesOf(t).length]!.skill.join("+"));
    expect([...new Set(less)]).toEqual(["acc+arm"]);
  });
  it("being a route runner is his own: both ratings, never a loss, nobody made before", () => {
    const p = toPlayer(made("WR", 1, true)) as any, at = (rte: number, rel: number, more = {}) => craft({ ...p, a: { ...p.a, rte, rel }, ...more }, "ball");
    expect(at(95, 95)).toBeGreaterThan(0.2);
    expect([at(95, 80), at(80, 95), at(95, 95, { worth: undefined })]).toEqual([0, 0, 0]);
    for (let v = 60; v < 99; v++) expect(at(v + 1, 95)).toBeGreaterThanOrEqual(at(v, 95));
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
