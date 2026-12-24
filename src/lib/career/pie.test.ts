import { describe, expect, it } from "vitest";
import { CAREER_POSITIONS, type Build, type BuilderTable, type CareerPlayer, type Pie } from "./contract";
import { attrsOf, blankBuild, breakthrough, fill, left, maxOf, raiseMax, RAISE_PAST, retoolOk, setCeil, settle } from "./math";
import { TABLES } from "./nba/engine/tables";
import { badgesOn, toGame } from "./nba/engine/player";
import { fxOf } from "@/lib/rebuild/nba/play/career";
import { alwaysOn, HEAT_DOWNS, perksOf, signatureOf } from "./nfl/engine/badges";
import { SKILL } from "./nfl/engine/slices";
import { tables } from "./nfl/engine/tables";
import { abilitiesOf, biggest, carried, evenPie, nextAt, nudge, pieOk, shift, tierNow } from "./pie";

const ALL: BuilderTable[] = [...CAREER_POSITIONS.nba.map((p) => TABLES[p as keyof typeof TABLES]), ...Object.values(tables())];
/** Ways to cut the skill pie: one in 23 of them all, which still reaches every corner. */
function cuts(n: number): number[][] {
  const out: number[][] = [];
  const max = biggest(n) / 5;
  const go = (a: number[], room: number) => {
    if (a.length === n - 1) return void (room >= 1 && room <= max && out.push([...a, room]));
    for (let i = 1; i <= Math.min(max, room); i++) go([...a, i], room - i);
  };
  go([], 20);
  return out.filter((_, i) => i % 23 === 0).map((c) => c.map((x) => x * 5));
}
const skillPie = (t: BuilderTable, c: number[], body = evenPie(t).body): Pie => ({ skill: Object.fromEntries(t.pies.skill.map((s, i) => [s.k, c[i]!])), body });
const avg = (b: Build, ks: string[]) => ks.reduce((n, k) => n + b.ceil[k]!, 0) / ks.length;
const player = (b: Build, now = b.ceil): CareerPlayer => ({ id: "me", first: "A", last: "B", num: "1", town: "", origin: "", sport: "nba", pos: b.pos, age: 22, body: b.body, ceil: b.ceil, ...(b.pie ? { pie: b.pie } : {}), now, part: {}, points: 0, breaks: 9, look: { skin: "#8d5b3e", head: "a", face: {}, hair: { style: "x", color: "#111111" }, beard: { style: "x", color: "#111111" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 });

describe("the pies", () => {
  it("every attribute sits in exactly one slice, and every slice gives something", () => {
    for (const t of ALL) {
      const got = [...t.pies.skill, ...t.pies.body].flatMap((s) => s.attrs);
      expect([...got].sort(), t.pos).toEqual([...attrsOf(t)].sort());
      for (const s of t.pies.skill) expect(s.main.name && s.main.note && s.second?.name && s.second.note, `${t.pos} ${s.k}`).toBeTruthy();
      for (const s of t.pies.body) expect(s.main.note).toBeTruthy();
      expect(new Set(t.pies.skill.map((s) => s.main.id)).size).toBe(t.pies.skill.length);
    }
  });

  it("cutting keeps 100 percent, whole steps and the limits, whatever is pressed", () => {
    for (const t of ALL) {
      let p = evenPie(t);
      expect(pieOk(t, p), t.pos).toBe(true);
      for (let i = 0; i < 300; i++) {
        const kind = i % 3 ? "skill" : "body";
        const list = t.pies[kind];
        const [a, b] = [list[(i * 7) % list.length]!.k, list[(i * 5 + 1) % list.length]!.k];
        p = i % 2 ? nudge(t, p, kind, a, i % 5 ? 1 : -1) : shift(t, p, kind, a, b, (1 + (i % 4)) * 5);
        expect(pieOk(t, p)).toBe(true);
      }
    }
  });

  it("nobody is great at everything: the strongest builds at every position have a real weakness", () => {
    for (const t of ALL) {
      const body = t.starters[5]!.build;
      const nfl = (CAREER_POSITIONS.nfl as string[]).includes(t.pos);
      let best = 0;
      for (const c of cuts(t.pies.skill.length)) {
        const b = t.fill({ ...body, pie: skillPie(t, c) });
        const groups = t.pies.skill.map((s) => avg(b, s.attrs)).sort((x, y) => y - x);
        // Great means 90. Two slices can get there, never all. An edge rusher can cut three even ones and be poor at the other two.
        expect(groups.filter((g) => g >= 90).length, `${t.pos} ${c.join("/")}`).toBeLessThanOrEqual(nfl && groups.length === 5 ? 3 : 2);
        if (groups[0]! >= 95) expect(groups.at(-1)!, `${t.pos} ${c.join("/")}`).toBeLessThan(nfl ? 84 : 80);
        best = Math.max(best, t.overall(b.ceil));
      }
      expect(best, t.pos).toBeGreaterThanOrEqual(84);
      expect(best, t.pos).toBeLessThanOrEqual(95);
    }
  }, 20_000);

  it("an even cut is never the best one", () => {
    for (const t of ALL) {
      const body = t.starters[5]!.build;
      const even = t.overall(t.fill({ ...body, pie: evenPie(t) }).ceil);
      const top = Math.max(...cuts(t.pies.skill.length).map((c) => t.overall(t.fill({ ...body, pie: skillPie(t, c) }).ceil)), ...t.starters.map((s) => t.overall(s.build.ceil)));
      expect(top, t.pos).toBeGreaterThan(even);
    }
  }, 20_000);

  it("sliders can't get past the slice or the points", () => {
    for (const t of ALL) {
      let b = blankBuild(t, t.starters[0]!.build.body, t.starters[0]!.build.pie);
      for (const k of attrsOf(t)) b = setCeil(t, b, k, 99);
      expect(left(t, b)).toBeGreaterThanOrEqual(0);
      for (const k of attrsOf(t)) expect(b.ceil[k]!, `${t.pos} ${k}`).toBeLessThanOrEqual(maxOf(t, b.body, k, b.pie));
      expect(settle(t, b).ceil).toEqual(b.ceil);
    }
  });

  it("ready-made builds: legal pies, points spent, six different names, good but not finished", () => {
    for (const t of ALL) {
      expect(t.starters.length, t.pos).toBe(6);
      expect(new Set(t.starters.map((s) => s.name)).size, t.starters.map((s) => s.name).join()).toBe(6);
      for (const s of t.starters) {
        expect(pieOk(t, s.build.pie!), `${t.pos} ${s.name}`).toBe(true);
        expect(settle(t, s.build).ceil).toEqual(s.build.ceil);
        expect(left(t, s.build), `${t.pos} ${s.name}`).toBeGreaterThanOrEqual(0);
        expect(left(t, s.build), `${t.pos} ${s.name}`).toBeLessThan(12);
        const o = t.overall(s.build.ceil);
        expect(o, `${t.pos} ${s.name}`).toBeGreaterThanOrEqual(80);
        expect(o, `${t.pos} ${s.name}`).toBeLessThanOrEqual(93);
        expect(s.note.length).toBeGreaterThan(10);
      }
    }
  });

  it("feats push a weak slice a little, never into a strength", () => {
    const t = TABLES.PG;
    const b = t.starters[0]!.build;
    let p = { ...player(b), breaks: 99 };
    for (let i = 0; i < 40; i++) p = breakthrough(p, "orb", t);
    expect(p.ceil["orb"]).toBe(maxOf(t, b.body, "orb", b.pie) + RAISE_PAST);
    expect(p.ceil["orb"]).toBe(raiseMax(t, p, "orb"));
    expect(p.breaks).toBeGreaterThan(80);
    // A player made before pies keeps his old limit.
    const { pie: _, ...old } = { ...player(b), breaks: 99 };
    let q: CareerPlayer = old;
    for (let i = 0; i < 60; i++) q = breakthrough(q, "orb", t);
    expect(q.ceil["orb"]).toBe(99);
  });

  it("a re-tool stays inside the pie", () => {
    const t = TABLES.SG;
    const was = t.starters[0]!.build;
    expect(retoolOk(t, was, { ...was, ceil: { ...was.ceil, tp: was.ceil["tp"]! - 1 } })).toBe(true);
    expect(retoolOk(t, was, { ...was, ceil: { ...was.ceil, orb: 90 } })).toBe(false);
  });

  it("a bigger slice means a stronger ability, and the shares it asks for really give it", () => {
    for (const t of ALL) {
      const n = t.pies.skill.length;
      const [a, c, ...rest] = t.pies.skill.map((s) => s.k);
      const even = abilitiesOf(t, evenPie(t));
      expect(even.main.level).toBe(1);
      const need = nextAt("main", { ...even.main, level: 2 }, n)!;
      let p = evenPie(t);
      for (let i = 0; i < 20 && p.skill[a!]! < need; i++) p = nudge(t, p, "skill", a!, 1);
      expect(p.skill[a!], t.pos).toBe(need);
      expect(abilitiesOf(t, p).main).toMatchObject({ level: 3, pct: need });
      expect(rest.length + (c ? 2 : 0)).toBe(n);
    }
  });

  it("two even slices: the one he put first leads", () => {
    const t = TABLES.SG;
    const pie = skillPie(t, [35, 35, 10, 10, 10]);
    expect(abilitiesOf(t, pie).main.slice.k).toBe("fin");
    expect(abilitiesOf(t, { ...pie, lead: "sht" }).main.slice.k).toBe("sht");
    expect(t.archetype({ ...t.starters[0]!.build, pie: { ...pie, lead: "sht" } }).name).toBe("Shot Creator");
  });

  it("abilities grow with the slice's ratings and stop where the slice's size says", () => {
    const h = (level: 1 | 2 | 3) => ({ slice: TABLES.PG.pies.skill[1]!, pct: 0, level });
    const at = (v: number) => ({ mid: v, tp: v, ft: v });
    expect(tierNow(h(3), at(50))).toBe(1);
    expect(tierNow(h(3), at(75))).toBe(3);
    expect(tierNow(h(3), at(95))).toBe(5);
    expect(tierNow(h(1), at(95))).toBe(2);
  });

  it("basketball: the main ability lights, the second one and the body edge are always on", () => {
    const t = TABLES.SG;
    const s = t.starters[1]!; // attacks the rim, cut for vertical
    const p = player(s.build);
    const c = carried(t, p)!;
    expect(c.main.slice.k).toBe("fin");
    expect(badgesOn(p)["sig.downhill"]).toBe(c.main.tier);
    const pl = toGame(p);
    expect(pl.cx?.sig).toBe("sig.downhill");
    expect(c.edge?.slice.k).toBe("vrt");
    expect(fxOf(pl, "hops")).toBeGreaterThan(0);
    expect(fxOf(pl, "deadeye")).toBe(0);
    const { pie: _, ...old } = p;
    expect(toGame(old).cx?.two).toBeUndefined();
    expect(fxOf(toGame(old), "hops")).toBe(0);
  });

  it("football: every slice's main ability does something, and the second one is on every snap", () => {
    for (const t of Object.values(tables()))
      for (const s of t.pies.skill) {
        let pie = evenPie(t);
        for (let i = 0; i < 6; i++) pie = nudge(t, pie, "skill", s.k, 1);
        const p = { ...player(t.fill({ ...t.starters[0]!.build, pie })), sport: "nfl" as const };
        const sig = signatureOf(p)!;
        expect(sig.name, `${t.pos} ${s.k}`).toBe(s.main.name);
        expect(HEAT_DOWNS).toContain(sig.downs);
        expect(!!sig.ab || Object.values(sig.hot ?? {}).some((v) => (v ?? 0) > 0), `${t.pos} ${s.k}`).toBe(true);
        const on = alwaysOn(p);
        expect(Object.values(on.perks).every((v) => (v ?? 0) > 0) && Object.keys(on.perks).length > 0).toBe(true);
        expect(perksOf(p)).toEqual(on.perks);
      }
    expect(Object.values(SKILL).flat().length).toBe(34);
  });

  it("spending the points for him is quick enough to do on every step of a drag", () => {
    const t = TABLES.SF;
    const b = t.starters[0]!.build;
    const t0 = performance.now();
    for (let i = 0; i < 20; i++) fill(t, b);
    expect((performance.now() - t0) / 20).toBeLessThan(40);
  });
});
