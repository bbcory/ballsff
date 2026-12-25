import { describe, expect, it } from "vitest";
import { CAREER_POSITIONS, type Build, type BuilderTable, type CareerPlayer, type Pie } from "./contract";
import { categories, fitBadges, maxPoints, setBadge, spendOf, usedIn, wornTier } from "./badge-points";
import { animOpen, attrsOf, bestOverall, blankBuild, breakthrough, fill, fillRest, left, maxOf, poolOf, raiseMax, RAISE_PAST, retoolOk, ROOM, setCeil, settle } from "./math";
import { TABLES } from "./nba/engine/tables";
import { badgesOn, toGame } from "./nba/engine/player";
import { fxOf } from "@/lib/rebuild/nba/play/career";
import { alwaysOn, HEAT_DOWNS, perksOf, signatureOf } from "./nfl/engine/badges";
import { SKILL } from "./nfl/engine/slices";
import { tables } from "./nfl/engine/tables";
import { abilitiesOf, carried, choicesOf, evenPie, pieOf, pieOk, shapeOf, sliceOf, sliceOk, tierNow } from "./pie";
import { ANIMS } from "./nba/engine/anims";
import { BADGES } from "./nba/engine/badges";
import { ANIMS as FANIMS } from "./nfl/engine/anims";
import { BADGES as FBADGES } from "./nfl/engine/badges";
import { hotOf } from "./nba/engine/slices";
import { GLYPHS } from "@/components/career/glyphs";

const ALL: BuilderTable[] = [...CAREER_POSITIONS.nba.map((p) => TABLES[p as keyof typeof TABLES]), ...Object.values(tables())];
const nba = (t: BuilderTable) => (CAREER_POSITIONS.nba as string[]).includes(t.pos);
const defsOf = (t: BuilderTable) => (nba(t) ? BADGES : FBADGES);
const skillPie = (t: BuilderTable, c: number[], body = evenPie(t).body): Pie => ({ skill: Object.fromEntries(t.pies.skill.map((s, i) => [s.k, c[i]!])), body });
const avg = (b: Build, ks: string[]) => ks.reduce((n, k) => n + b.ceil[k]!, 0) / ks.length;
const player = (b: Build, now = b.ceil): CareerPlayer => ({ id: "me", first: "A", last: "B", num: "1", town: "", origin: "", sport: "nba", pos: b.pos, age: 22, body: b.body, ceil: b.ceil, ...(b.pie ? { pie: b.pie } : {}), now, part: {}, points: 0, breaks: 9, look: { skin: "#8d5b3e", head: "a", face: {}, hair: { style: "x", color: "#111111" }, beard: { style: "x", color: "#111111" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 });

describe("the pies", () => {
  it("every attribute sits in exactly one slice, and every slice gives something", () => {
    for (const t of ALL) {
      const got = [...t.pies.skill, ...t.pies.body].flatMap((s) => s.attrs);
      expect([...got].sort(), t.pos).toEqual([...attrsOf(t)].sort());
      for (const s of t.pies.skill) expect(s.main.name && s.main.note && s.second?.name && s.second.note && s.alt?.pure.note, `${t.pos} ${s.k}`).toBeTruthy();
      for (const s of t.pies.body) expect(s.main.note).toBeTruthy();
      expect(new Set(t.pies.skill.map((s) => s.main.id)).size).toBe(t.pies.skill.length);
    }
  });

  it("every set pie is legal, different, has its own archetype name, and each position has plenty", () => {
    for (const t of ALL) {
      const { skill, body } = t.pies.sets;
      expect(skill.length, t.pos).toBeGreaterThanOrEqual(17);
      expect(new Set(skill.map(String)).size).toBe(skill.length);
      expect(new Set(body.map(String)).size).toBe(body.length);
      for (const c of skill) for (const x of body) expect(pieOk(t, pieOf(t, c, x)), `${t.pos} ${c} ${x}`).toBe(true);
      const names = skill.map((c) => t.archetype({ ...t.starters[0]!.build, pie: pieOf(t, c, [25, 25, 25, 25]) }).name);
      expect(new Set(names).size, `${t.pos} ${names.filter((n, i) => names.indexOf(n) !== i).join()}`).toBe(names.length);
      expect(skill.map((c) => shapeOf(t, pieOf(t, c, body[0]!))).filter((x) => x === "even").length).toBe(1);
      expect(skill.some((c) => shapeOf(t, pieOf(t, c, body[0]!)) === "pure")).toBe(true);
    }
  });

  it("nobody is great at everything: the strongest builds at every position have a real weakness", () => {
    for (const t of ALL) {
      const body = t.starters[5]!.build;
      const nfl = (CAREER_POSITIONS.nfl as string[]).includes(t.pos);
      let best = 0;
      for (const c of t.pies.sets.skill) {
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
      const top = Math.max(...t.pies.sets.skill.map((c) => t.overall(t.fill({ ...body, pie: skillPie(t, c) }).ceil)), ...t.starters.map((s) => t.overall(s.build.ceil)));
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

  it("the archetype decides what he can choose from: three real choices of each, a specialist's own among them", () => {
    for (const t of ALL)
      for (const c of t.pies.sets.skill) {
        const pie = pieOf(t, c, t.pies.sets.body[0]!);
        const { main, second } = choicesOf(t, pie);
        const shape = shapeOf(t, pie);
        const at = `${t.pos} ${c}`;
        expect(main.length, at).toBe(shape === "even" ? t.pies.skill.length : 3);
        expect(second.length, at).toBe(shape === "even" ? t.pies.skill.length : 3);
        expect(new Set(main.map((h) => h.ability.name)).size, at).toBe(main.length);
        expect(new Set(second.map((h) => h.ability.name)).size, at).toBe(second.length);
        expect(main.some((h) => h.ability.id.startsWith("pure.")), at).toBe(shape === "pure");
        expect(main[0]!.level).toBe(shape === "pure" ? 3 : shape === "pair" ? 2 : 1);
        for (const h of main) expect(abilitiesOf(t, { ...pie, main: h.ability.id }).main.ability.id).toBe(h.ability.id);
        for (const h of second) expect(abilitiesOf(t, { ...pie, second: h.ability.id }).second.ability.id).toBe(h.ability.id);
        // One from another archetype isn't his to have.
        expect(abilitiesOf(t, { ...pie, main: "nope" }).main.ability.id).toBe(main[0]!.ability.id);
      }
  });

  it("badge points follow the slices", () => {
    for (const t of ALL) {
      const defs = defsOf(t);
      for (const d of defs) if (d.kind === "skill" && (!d.positions || d.positions.includes(t.pos))) expect(t.pies.badges[d.id] === "body" || t.pies.skill.some((s) => s.k === t.pies.badges[d.id]), `${t.pos} ${d.id}`).toBe(true);
      for (const c of t.pies.sets.skill) {
        const p = { pos: t.pos, pie: pieOf(t, c, t.pies.sets.body[0]!) };
        const max = maxPoints(t, p, defs);
        for (const s of t.pies.skill) expect(max[s.k], `${t.pos} ${s.k} ${c}`).toBeGreaterThanOrEqual(1);
        const all = t.pies.skill.reduce((n, s) => n + max[s.k]!, 0);
        expect(all, `${t.pos} ${c}`).toBeGreaterThan(20);
        expect(all, `${t.pos} ${c}`).toBeLessThan(36);
      }
    }
    // A defender gets a lot on defense and almost nothing for shooting.
    const t = TABLES.SG;
    const max = maxPoints(t, { pos: "SG", pie: pieOf(t, [10, 5, 30, 40, 15], [25, 25, 25, 25]) }, BADGES);
    expect(max["def"]).toBeGreaterThan(max["sht"]! * 4);
  });

  it("badges: points unlock by playing, go on as high as the ratings allow, and never past what he has", () => {
    const t = TABLES.SG;
    const none = new Set<string>();
    const base = player(t.fill({ ...t.starters[0]!.build, pie: pieOf(t, [50, 15, 15, 10, 10], [25, 25, 25, 25]) }));
    const start = categories(t, base, BADGES);
    expect(start[0]).toMatchObject({ k: "fin", have: 2 });
    const d = BADGES.find((x) => x.id === "acrobat")!;
    expect(setBadge(t, base, d, 3, BADGES, "pro", none)).toBe(base);
    let p = { ...base, badges: Object.fromEntries(BADGES.filter((x) => x.group === "fin").map((x) => [x.id, { xp: 300, tier: 0 as const }])) };
    const have = categories(t, p, BADGES)[0]!;
    expect(have.have).toBeGreaterThan(8);
    expect(have.have).toBeLessThanOrEqual(have.max);
    p = setBadge(t, p, d, 2, BADGES, "pro", none) as typeof p;
    expect(spendOf(p)).toEqual({ acrobat: 2 });
    expect(wornTier(p, "acrobat")).toBe(2);
    expect(badgesOn(p)["acrobat"]).toBe(2);
    for (const x of BADGES) for (const v of [4, 3, 2, 1] as const) p = setBadge(t, p, x, v, BADGES, "pro", none) as typeof p;
    for (const c of categories(t, p, BADGES)) expect(usedIn(t, c.k, spendOf(p), BADGES), c.k).toBeLessThanOrEqual(c.have);
    // His lay-ups go: the badge comes down with them.
    const old = fitBadges(t, { ...p, now: { ...p.now, lay: 40 } }, BADGES, "pro", none);
    expect(spendOf(old)["acrobat"]).toBeUndefined();
    // Off again.
    expect(spendOf(setBadge(t, p, d, 0, BADGES, "pro", none))["acrobat"]).toBeUndefined();
  });

  it("the best moves belong to archetypes, every slice has some, and an old player only needs the ratings", () => {
    const t = TABLES.SG;
    const all99 = Object.fromEntries(attrsOf(t).map((k) => [k, 99]));
    const slasher = { ...player(t.starters[0]!.build, all99), pie: pieOf(t, [50, 15, 15, 10, 10], [15, 55, 15, 15]) };
    const windmill = ANIMS.find((a) => a.id === "dunk.windmill")!;
    const elite = ANIMS.find((a) => a.id === "handles.elite")!;
    expect(animOpen(windmill, slasher)).toBe(true);
    expect(animOpen(elite, slasher)).toBe(false);
    const { pie: _, ...old } = slasher;
    expect(animOpen(elite, old)).toBe(true);
    for (const x of ALL) {
      const anims = nba(x) ? ANIMS : FANIMS.filter((a) => a.positions.includes(x.pos as never));
      for (const a of anims) if (a.slice) expect(x.pies.sets.skill.some((c) => x.pies.sets.body.some((b) => sliceOk(a, pieOf(x, c, b)))), `${x.pos} ${a.id}`).toBe(true);
    }
  });

  it("basketball: an ability made of badge numbers has every one of them", () => {
    for (const s of TABLES.SG.pies.skill) for (const id of [s.alt!.main.id, s.alt!.pure.id]) expect(Object.values(hotOf(id, 1) ?? {}).every((v) => v > 0) && !!hotOf(id, 1), id).toBe(true);
    expect(sliceOf(TABLES.SG, "tp")?.slice.k).toBe("sht");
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

  it("football: every ability does something, and the second one is on every snap", () => {
    for (const t of Object.values(tables()))
      for (const c of t.pies.sets.skill) {
        const pie = pieOf(t, c, [25, 25, 25, 25]);
        const { main, second } = choicesOf(t, pie);
        for (let i = 0; i < Math.max(main.length, second.length); i++) {
          const m = main[i % main.length]!;
          const p = { ...player(t.starters[0]!.build), pie: { ...pie, main: m.ability.id, second: second[i % second.length]!.ability.id }, sport: "nfl" as const };
          const sig = signatureOf(p)!;
          expect(sig.name).toBe(m.ability.name);
          expect(HEAT_DOWNS).toContain(sig.downs);
          expect(!!sig.ab || Object.values(sig.hot ?? {}).some((v) => (v ?? 0) > 0), `${t.pos} ${sig.name}`).toBe(true);
          const on = alwaysOn(p);
          expect(Object.values(on.perks).every((v) => (v ?? 0) > 0) && Object.keys(on.perks).length > 0, `${t.pos} ${p.pie.second}`).toBe(true);
          expect(perksOf(p)).toEqual(on.perks);
        }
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

it("every ability's icon is a drawing a phone can draw", () => {
  // A move with one number, or a line from nowhere, and the whole icon comes out blank.
  for (const [k, d] of Object.entries(GLYPHS)) expect(/[ML]-?[\d.]+(?=[A-Za-z]|$)/.test(d), k).toBe(false);
});

describe("building it by hand", () => {
  it("a new build starts at its minimums with every point still to spend", () => {
    for (const t of ALL) {
      const b = blankBuild(t, undefined, skillPie(t, t.pies.sets.skill[0]!));
      expect(left(t, b), t.pos).toBe(poolOf(t, b));
      for (const k of attrsOf(t)) expect(b.ceil[k], `${t.pos} ${k}`).toBe(Math.round(t.floor(k, b.body)));
      expect(t.overall(b.ceil), t.pos).toBeLessThan(70);
    }
  }, 60_000);

  it("there is room past what the game spends for him, and never the points to use it everywhere", () => {
    for (const t of ALL)
      for (const c of t.pies.sets.skill) {
        const b = blankBuild(t, undefined, skillPie(t, c));
        const auto = t.fill(b);
        const all = { ...b, ceil: Object.fromEntries(attrsOf(t).map((k) => [k, maxOf(t, b.body, k, b.pie)])) };
        // Somewhere he can go higher than the ready-made build does, by a few points at most.
        expect(attrsOf(t).some((k) => maxOf(t, b.body, k, b.pie) > auto.ceil[k]!), `${t.pos} ${c}`).toBe(true);
        for (const k of attrsOf(t)) expect(maxOf(t, b.body, k, b.pie), `${t.pos} ${k}`).toBeLessThanOrEqual(Math.round(t.max(k, b.body)));
        expect(left(t, all), `${t.pos} ${c}`).toBeLessThan(0);
        expect(ROOM.most).toBeLessThanOrEqual(8);
      }
  }, 60_000);

  // (Somebody patient uses every tie, which lifts ratings for nothing: "Best" counts that since Dec 25, 2026.)
  it("the best a build can be is close to the ready-made one: worth the work, never broken", () => {
    for (const t of ALL)
      for (const c of t.pies.sets.skill) {
        const b = blankBuild(t, undefined, skillPie(t, c));
        const [auto, best] = [t.overall(t.fill(b).ceil), bestOverall(t, b)];
        expect(best, `${t.pos} ${c}`).toBeGreaterThanOrEqual(auto);
        expect(best - auto, `${t.pos} ${c}`).toBeLessThanOrEqual(7);
        expect(best, `${t.pos} ${c}`).toBeLessThanOrEqual(95);
      }
  }, 60_000);

  it("one rating pushed to its limit is paid for, and the rest can be spent for him without touching it", () => {
    for (const t of ALL) {
      const blank = blankBuild(t, undefined, skillPie(t, t.pies.sets.skill[0]!));
      const k = attrsOf(t).reduce((a, x) => (maxOf(t, blank.body, x, blank.pie) > maxOf(t, blank.body, a, blank.pie) ? x : a));
      const mine = setCeil(t, blank, k, 99);
      expect(mine.ceil[k], t.pos).toBe(maxOf(t, blank.body, k, blank.pie));
      expect(left(t, mine), t.pos).toBeLessThan(poolOf(t, blank));
      const done = fillRest(t, mine);
      for (const x of attrsOf(t)) expect(done.ceil[x]!, `${t.pos} ${x}`).toBeGreaterThanOrEqual(mine.ceil[x]!);
      expect(left(t, done), t.pos).toBeGreaterThanOrEqual(0);
      expect(left(t, done), t.pos).toBeLessThan(poolOf(t, blank) * 0.05);
    }
  });
});

describe("telling abilities apart", () => {
  const every = (t: BuilderTable) => [...t.pies.skill.flatMap((s) => [s.main, s.alt!.main, s.alt!.pure, s.second!, s.alt!.second]), ...t.pies.body.map((s) => s.main)];
  it("no two at a position share a name or an icon, and every icon can be drawn", () => {
    for (const t of ALL) {
      const list = every(t);
      expect(new Set(list.map((a) => a.name)).size, t.pos).toBe(list.length);
      expect(new Set(list.map((a) => a.icon)).size, t.pos).toBe(list.length);
      for (const a of list) expect(GLYPHS[a.icon], `${t.pos} ${a.name}: ${a.icon}`).toMatch(/^M/);
    }
  });
  it("says what each one does, in the game's own numbers, and what fills it", () => {
    for (const t of ALL) {
      for (const a of every(t))
        for (const tier of [1, 5]) {
          const fx = t.effects(a.id, tier);
          expect(fx.length, `${t.pos} ${a.id}`).toBeGreaterThan(0);
          for (const x of fx) expect(x.label.length > 3 && !/NaN|undefined|Infinity/.test(x.v), `${t.pos} ${a.id} ${x.label} ${x.v}`).toBe(true);
        }
      for (const s of t.pies.skill) expect(t.fills(s.k).length, `${t.pos} ${s.k}`).toBeGreaterThan(0);
      expect(t.lasts(5)).toMatch(/snaps|seconds/);
    }
  });
});
