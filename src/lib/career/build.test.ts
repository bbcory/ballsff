import { describe, expect, it } from "vitest";
import { freeOf, halfOk, movesOf, nudge, push, rebuild, sides, stylesOf, wordFor } from "./build";
import { sliceSays } from "./open-view";
import { CAREER_POSITIONS, type BuilderTable } from "./contract";
import { attrsOf, left } from "./math";
import { ANIMS } from "./nba/engine/anims";
import { TABLES } from "./nba/engine/tables";
import { ANIMS as FANIMS } from "./nfl/engine/anims";
import { tables } from "./nfl/engine/tables";
import { pieOf, pieOk } from "./pie";

const ALL: BuilderTable[] = [...Object.values(TABLES), ...Object.values(tables())];
const nba = (t: BuilderTable) => (CAREER_POSITIONS.nba as string[]).includes(t.pos);

describe("building him by the bars", () => {
  it("more here is less there: every push keeps a legal pie, and says who paid", () => {
    for (const t of ALL)
      for (const kind of ["skill", "body"] as const) {
        let pie = pieOf(t, t.pies.sets.skill[0]!, t.pies.sets.body[0]!);
        for (let i = 0; i < 60; i++) {
          const k = t.pies[kind][(i * 7) % t.pies[kind].length]!.k;
          const by = i % 3 === 2 ? -1 : 1;
          const r = push(t, pie, kind, k, by);
          if (!r) continue;
          expect(pieOk(t, r.pie), `${t.pos} ${kind}`).toBe(true);
          expect(r.pie[kind][k]! - pie[kind][k]!).toBe(5 * by);
          expect(r.pie[kind][r.other.k]! - pie[kind][r.other.k]!).toBe(-5 * by);
          pie = r.pie;
        }
      }
  });
  it("his best slice pays last, and gets what another gives up", () => {
    const t = TABLES.SG;
    const pie = pieOf(t, [10, 45, 25, 15, 5], [25, 25, 25, 25]);
    expect(push(t, pie, "skill", "fin", 1)!.other.k).toBe("ply");
    expect(push(t, pie, "skill", "ply", -1)!.other.k).toBe("sht");
    expect(push(t, pie, "skill", "reb", -1)).toBeNull();
    expect(push(t, pieOf(t, [10, 50, 25, 10, 5], [25, 25, 25, 25]), "skill", "sht", 1)).toBeNull();
  });
  it("a style is a finished player at every position: named, legal, every point placed", () => {
    for (const t of ALL) {
      const s = stylesOf(t);
      expect(new Set(s.map((x) => x.name)).size, t.pos).toBe(6);
      for (const x of s) {
        expect(left(t, x.build), `${t.pos} ${x.name}`).toBeLessThan(12);
        expect(t.overall(x.build.ceil), `${t.pos} ${x.name}`).toBeLessThanOrEqual(x.best);
        const { great, less } = sides(t, x.build);
        expect(great.length, `${t.pos} ${x.name}`).toBeGreaterThan(0);
        expect(less.length).toBe(2);
        expect(great.some((k) => less.includes(k))).toBe(false);
        for (const k of [...great, ...less]) expect(attrsOf(t)).toContain(k);
      }
    }
  });
  it("the moves shown are ones he'll really have", () => {
    for (const t of ALL)
      for (const s of stylesOf(t)) {
        const m = movesOf(nba(t) ? ANIMS : FANIMS, s.build);
        expect(new Set(m.map((a) => a.slot)).size).toBe(m.length);
        for (const a of m) for (const [k, v] of Object.entries(a.need)) expect(s.build.ceil[k]!, `${t.pos} ${a.name}`).toBeGreaterThanOrEqual(v);
      }
  });
  it("a push spends his points again, and the slice he pushed goes up", () => {
    const t = TABLES.SG;
    const b = stylesOf(t)[0]!.build;
    const r = push(t, b.pie!, "skill", "def", 1)!;
    const next = rebuild(t, b, { pie: r.pie });
    expect(next.ceil["pdf"]!).toBeGreaterThan(b.ceil["pdf"]!);
    expect(left(t, next)).toBeGreaterThanOrEqual(0);
    expect(wordFor(96)).toBe("Elite");
  });
});

describe("the open builder's pies: no slice moves by itself", () => {
  it("down leaves it free, up takes only what is free, and a whole cut is a legal pie", () => {
    for (const t of ALL)
      for (const kind of ["skill", "body"] as const) {
        const start = pieOf(t, t.pies.sets.skill[0]!, t.pies.sets.body[0]!)[kind];
        let cut = start;
        for (let i = 0; i < 200; i++) {
          const k = t.pies[kind][(i * 7) % t.pies[kind].length]!.k;
          const by = (i * 5) % 7 < 4 ? -1 : 1;
          const next = nudge(t, cut, kind, k, by);
          if (by > 0 && freeOf(cut) === 0) expect(next).toBeNull();
          if (!next) continue;
          for (const s of t.pies[kind]) expect(next[s.k]! - cut[s.k]!, `${t.pos} ${kind}`).toBe(s.k === k ? 5 * by : 0);
          cut = next;
          expect(freeOf(cut)).toBeGreaterThanOrEqual(0);
          const whole = { ...pieOf(t, t.pies.sets.skill[0]!, t.pies.sets.body[0]!), [kind]: cut };
          expect(pieOk(t, whole)).toBe(freeOf(cut) === 0);
          expect(halfOk(t, kind, cut)).toBe(freeOf(cut) > 0);
        }
      }
  });

  it("a kept cut that doesn't fit is let go", () => {
    const t = ALL[0]!;
    for (const bad of [undefined, null, 5, {}, { nope: 95 }, Object.fromEntries(t.pies.skill.map((s) => [s.k, 0])), Object.fromEntries(t.pies.skill.map((s) => [s.k, 17]))]) expect(halfOk(t, "skill", bad)).toBe(false);
  });

  it("every skill slice says what it does", () => {
    for (const t of ALL) for (const s of t.pies.skill) expect(sliceSays(s), `${t.pos} ${s.name}`).not.toBe("");
  });
});
