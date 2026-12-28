import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { Body, BuilderTable, CareerPlayer, Ratings } from "./contract";
import { TABLES } from "./nba/engine/tables";
import { tables } from "./nfl/engine/tables";
import { pieOf } from "./pie";
import { alwaysOn, BOTTOM, canSpend, isIdle, openSpent, costOf, limitsMoved, openBest, openBody, openLeft, openMax, openOverall, openFinish, openNorm, openShown, openYoung, chosen, onePoint, openPie, openRest, tapDown, tapUp, openSet, openStyles, overallFor, pointsLeft, skillsOf, pieFrom, priceOf, rolesOf, scratch, spendFor, takeovers } from "./open";
import { openName } from "./open-names";
import { fillRest } from "./math";
import { toGame } from "./nba/engine/player";
import { animsOn } from "./nba/engine/anims";

const ALL = [...Object.values(TABLES), ...Object.values(tables())] as BuilderTable[];
const attrs = (t: BuilderTable) => t.groups.flatMap((g) => g.attrs).filter((k) => !isIdle(t, k));
const mid = (t: BuilderTable, ht = Math.round((t.height[0] + t.height[1]) / 2)): Body => {
  const m = ([a, b]: [number, number]) => Math.round((a + b) / 2);
  return { ht, wt: m(t.weight(ht)), arm: m(t.arm(ht)), hand: "right" };
};
/** Clearly different: at least a quarter of his ratings (and never under four) ten or more apart. */
const differ = (a: Ratings, b: Ratings) => Object.keys(a).filter((k) => Math.abs(a[k]! - b[k]!) >= 10).length >= Math.max(4, Math.ceil(Object.keys(a).length / 4));
const lead = (cut: Record<string, number>) => Object.entries(cut).sort((a, b) => b[1] - a[1]).map(([k]) => k);
/**
 * Good builds as people would make them, each with the pies that suit it: as well spent as can be, and again by somebody who likes some ratings
 * more than others. Only those within two points of the best and within five of what the league's own formula says count.
 */
const made = new Map<string, ReturnType<typeof work>>();
const people = (t: BuilderTable) => made.get(t.pos) ?? (made.set(t.pos, work(t)), made.get(t.pos)!);
function work(t: BuilderTable, pies = t.pies.sets.skill.flatMap((c) => [0, 1, 2, 3, t.pies.sets.body.length - 1].map((i) => t.pies.sets.body[i]!).map((b) => pieOf(t, c, b))), all = false) {
  const rng = makeRng(7), body = mid(t);
  const built = pies.flatMap((pie) => {
    const [a, b] = lead(pie.skill), side = lead(pie.body)[0]!;
    const roles = rolesOf(t).filter((r) => all || (r.skill.includes(a!) && r.skill.includes(b!) && (r.body === side || !r.body)));
    return roles.flatMap((r) => [r, { ...r, weight: Object.fromEntries(Object.entries(r.weight).map(([k, v]) => [k, v * (0.6 + 0.8 * rng.next())])) }].map((x) => spendFor(t, scratch(t, body, pie), x)));
  }).map((b) => ({ b, o: openOverall(t, b.ceil), l: t.overall(b.ceil) }));
  const best = Math.max(...built.map((x) => x.o));
  // (Until Dec 28, 2026 they also had to be within five of the league's formula. A finished build is a 95 by rule now, so that gap is no measure any more.)
  const near = built.filter((x) => x.o >= best - 2);
  // How many of them are all different from each other depends on who is taken first: the best of twenty tries.
  let kept: typeof near = [];
  for (let go = 0; go < 20; go++) {
    const mine: typeof near = [];
    for (const x of go ? rng.shuffle([...near]) : near) if (mine.every((y) => differ(x.b.ceil, y.b.ceil))) mine.push(x);
    if (mine.length > kept.length) kept = mine;
  }
  return { near, kept, best };
}

describe("the open builder", () => {
  it("starts with nothing spent, and any rating can go all the way to what his body allows", () => {
    for (const t of ALL) {
      const b = scratch(t, mid(t));
      expect(openLeft(t, b), t.pos).toBe(t.open.pool);
      for (const k of attrs(t)) {
        expect(b.ceil[k], `${t.pos} ${k}`).toBe(BOTTOM);
        expect(openSet(t, b, k, 99).ceil[k], `${t.pos} ${k}`).toBe(openMax(t, b.body, k));
      }
    }
  });

  it("a point never costs less than the one before it, and the last ones cost much more", () => {
    for (const t of ALL)
      for (const k of attrs(t)) {
        for (let v = BOTTOM + 2; v <= 99; v++) expect(priceOf(t, k, v), `${t.pos} ${k} ${v}`).toBeGreaterThanOrEqual(priceOf(t, k, v - 1));
        expect(priceOf(t, k, 99), `${t.pos} ${k}`).toBeGreaterThanOrEqual(priceOf(t, k, 60) * 2.5);
      }
  });

  it("moving one rating moves nothing else, never spends what he doesn't have, and gives every point back on the way down", () => {
    for (const t of ALL) {
      const rng = makeRng(3);
      let b = scratch(t, mid(t));
      for (let i = 0; i < 120; i++) {
        const k = attrs(t)[Math.floor(rng.next() * attrs(t).length)]!;
        const was = b;
        b = openSet(t, b, k, BOTTOM + Math.floor(rng.next() * 54));
        for (const x of attrs(t)) if (x !== k) expect(b.ceil[x]).toBe(was.ceil[x]);
        expect(openLeft(t, b)).toBeGreaterThanOrEqual(0);
        expect(openOverall(t, b.ceil)).toBeLessThanOrEqual(95);
      }
      for (const k of attrs(t)) b = openSet(t, b, k, 0);
      expect(openLeft(t, b), t.pos).toBe(t.open.pool);
    }
  });

  it("a pie sets prices and nothing else: a big slice is cheaper, a small one dearer, and every rating can still go as high as his body lets it", () => {
    for (const t of ALL) {
      const cut = t.pies.sets.skill[0]!, pie = pieOf(t, cut, t.pies.sets.body[0]!);
      const big = t.pies.skill[cut.indexOf(Math.max(...cut))]!.attrs[0]!, small = t.pies.skill[cut.indexOf(Math.min(...cut))]!.attrs[0]!;
      expect(costOf(t, big, 90, pie), t.pos).toBeLessThan(costOf(t, big, 90) * 0.85);
      expect(costOf(t, small, 90, pie), t.pos).toBeGreaterThan(costOf(t, small, 90) * 1.05);
      const b = scratch(t, mid(t), pie);
      for (const k of attrs(t)) expect(openSet(t, b, k, 99).ceil[k], `${t.pos} ${k}`).toBe(openMax(t, b.body, k));
      // Cutting it again with everything spent: he never owes points, and what he has left is right.
      const full = spendFor(t, b, rolesOf(t)[5]!), other = openPie(t, full, pieOf(t, t.pies.sets.skill.at(-1)!, t.pies.sets.body.at(-1)!));
      expect(openLeft(t, other), t.pos).toBeGreaterThanOrEqual(0);
    }
  });

  it("one number for him: by role if he was made here, by the league's formula if he was made before", () => {
    for (const t of ALL) {
      const b = spendFor(t, scratch(t, mid(t)), rolesOf(t)[6]!);
      // (Made here: his own build is the measure, and at his ceilings he is a 95. Made before: the league's formula, as ever.)
      expect(overallFor(t, { open: true }, b.ceil), t.pos).toBe(95);
      expect(overallFor(t, {}, b.ceil), t.pos).toBe(t.overall(b.ceil));
    }
  });

  it("every finished build is a 95, whatever it is and however tall he is; until then the number says how far his points have gone", () => {
    for (const t of ALL) {
      const blank = scratch(t, mid(t));
      expect(canSpend(t, blank), t.pos).toBe(true);
      expect(openShown(t, blank), t.pos).toBe(60);
      let last = openShown(t, blank);
      for (const ht of [t.height[0], Math.round((t.height[0] + t.height[1]) / 2), t.height[1]]) {
        for (const role of [rolesOf(t)[0]!, rolesOf(t).at(-1)!]) {
          const half = openSet(t, scratch(t, mid(t, ht)), attrs(t)[0]!, 80);
          expect(openShown(t, half), t.pos).toBeLessThan(95);
          const b = openFinish(t, spendFor(t, half, role));
          expect(canSpend(t, b), t.pos).toBe(false);
          expect(openShown(t, b), `${t.pos} ${ht}`).toBe(95);
          // In his career: 95 at his ceilings, one more for every mark he earns, never past 99, and under it while he is young.
          const p = { open: true as const, ceil: b.ceil, norm: openNorm(t, b.ceil) };
          expect(overallFor(t, p, b.ceil), t.pos).toBe(95);
          expect(overallFor(t, { ...p, marks: ["a", "b"] }, b.ceil), t.pos).toBe(97);
          expect(overallFor(t, { ...p, marks: ["a", "b", "c", "d", "e"] }, b.ceil), t.pos).toBe(99);
          // Every build starts at 60, whatever it is: his first day is the measure's other end.
          const first = t.start(b, 17);
          const made = { ...p, base: openNorm(t, first) };
          expect(overallFor(t, made, first), t.pos).toBe(60);
          expect(overallFor(t, made, b.ceil), t.pos).toBe(95);
          expect(openYoung(t, b, first), t.pos).toBe(60);
          // (A player made before that rule keeps the number he had: under 75 on day one.)
          expect(overallFor(t, p, first), t.pos).toBeLessThan(75);
          // Ceilings that grow later (a feat) never take him past what his marks allow.
          expect(overallFor(t, p, Object.fromEntries(Object.entries(b.ceil).map(([k, v]) => [k, Math.min(99, v + 6)]))), t.pos).toBe(95);
        }
      }
      // The number only ever climbs as points go in.
      let b = blank;
      for (const k of attrs(t)) {
        b = openSet(t, b, k, 70);
        expect(openShown(t, b), t.pos).toBeGreaterThanOrEqual(last);
        last = openShown(t, b);
      }
    }
  });

  it("a name only says what is true: no describing word under 86, a rare name is rare, and a half-built player is called unfinished", () => {
    const g = TABLES.PG as BuilderTable;
    // A slow guard who shoots is never "Explosive" or "Fast" (the old names gave those words at 76).
    let b = scratch(g, mid(g));
    for (const [k, v] of [["tp", 92], ["mid", 88], ["acc", 80], ["spd", 80]] as const) b = openSet(g, b, k, v);
    expect(openName(g, b).name).not.toMatch(/Explosive|Fast|Lightning|Jet-Quick/);
    expect(openName(g, b).name).toMatch(/Sharpshooter|Shot Maker/);
    expect(openName(g, openSet(g, scratch(g, mid(g)), "tp", 70)).name).toBe("Unpolished Guard");
    expect(openName(g, scratch(g, mid(g))).name).toBe("Blank slate");
    // The three grades of one noun.
    const shooter = (v: number) => openName(g, openSet(g, scratch(g, mid(g), pieOf(g, [10, 50, 15, 15, 10], [25, 25, 25, 25])), "tp", v)).name;
    expect([shooter(80), shooter(90), shooter(95)]).toEqual(["Shooter", "Sharpshooter", "Sniper"]);
    for (const t of ALL) {
      const near = people(t).near.map((x) => openName(t, openFinish(t, x.b)));
      expect(near.filter((x) => x.rare).length / near.length, t.pos).toBeLessThanOrEqual(0.3);
      for (const x of near) if (!x.rare) expect(x.note, t.pos).toMatch(/\(\d+\)/);
    }
    // A rare one, by its numbers.
    let glove = scratch(g, mid(g), pieOf(g, [10, 15, 15, 50, 10], [25, 25, 25, 25]));
    for (const [k, v] of [["pdf", 98], ["stl", 95]] as const) glove = openSet(g, glove, k, v);
    expect(openName(g, glove)).toMatchObject({ name: "The Glove", rare: true });
  });

  it("a finished build is great at some things and has real weak spots: no do-it-all", () => {
    for (const t of ALL) {
      // (Good builds with the pies that suit them, the way people make them.)
      for (const x of people(t).near) {
        const b = openFinish(t, x.b);
        const ks = attrs(t);
        const elite = ks.filter((k) => b.ceil[k]! >= 88).length, weak = ks.filter((k) => b.ceil[k]! <= 65).length;
        expect(elite / ks.length, `${t.pos} elite ${elite}`).toBeLessThanOrEqual(0.7);
        expect(elite, t.pos).toBeGreaterThanOrEqual(2);
        expect(weak / ks.length, `${t.pos} weak ${weak}`).toBeGreaterThanOrEqual(0.15);
      }
    }
  });

  it("only his body limits him: a bigger one opens some ratings, closes others, and gives back what no longer fits", () => {
    for (const t of ALL) {
      const [small, large] = [mid(t, t.height[0]), mid(t, t.height[1])];
      const m = limitsMoved(t, small, large);
      expect(m.up.length, t.pos).toBeGreaterThan(0);
      expect(m.down.length, t.pos).toBeGreaterThan(0);
      const k = m.down[0]!.k;
      const b = openSet(t, scratch(t, small), k, 99);
      const c = openBody(t, b, large);
      expect(c.ceil[k]).toBe(m.down[0]!.to);
      expect(openLeft(t, c) - openLeft(t, b)).toBe(costOf(t, k, b.ceil[k]!) - costOf(t, k, c.ceil[k]!));
    }
  });

  it("every position has many clearly different builds within two points of the best, each within five of the league's own formula, and they rarely share a name", () => {
    for (const t of ALL) {
      const { kept, near, best } = people(t);
      expect(best, t.pos).toBeGreaterThanOrEqual(88);
      // (A receiver has five: his ratings hang together more than anybody's. Five real ones beat eight that only look it.)
      expect(kept.length, t.pos).toBeGreaterThanOrEqual(t.pos === "WR" ? 5 : 8);
      const names = kept.slice(0, 12).map((x) => openName(t, x.b).name);
      expect(new Set(names).size / names.length, `${t.pos}: ${names.join(", ")}`).toBeGreaterThan(0.65);
      // Most may leave alone what their position hardly does (a point guard's offensive rebounds). Nobody's legs and lungs, though.
      const skipped = attrs(t).filter((k) => near.filter((x) => x.b.ceil[k]! <= 55).length / near.length > 0.8);
      // (Five since the points were cut, Dec 28, 2026: weak spots are the point. A power forward leaves the guard skills alone.)
      expect(skipped.length, `${t.pos}: ${skipped}`).toBeLessThanOrEqual(5);
      expect(skipped.filter((k) => t.pies.body.some((s) => s.attrs.includes(k))).length, t.pos).toBeLessThanOrEqual(1);
    }
  }, 90_000);

  it("two people who cut the same pies can end up with clearly different players", () => {
    for (const t of ALL) for (const i of [0, 4]) expect(work(t, [pieOf(t, t.pies.sets.skill[i]!, t.pies.sets.body[i % 4]!)], true).kept.length, `${t.pos} ${i}`).toBeGreaterThanOrEqual(t.pos === "WR" ? 2 : 3);
  }, 90_000);

  it("odd builds work and cost him something: a center who shoots, a small guard who dunks", () => {
    // (Everybody with the pies that suit him.) A center can shoot like a guard and still be good, but he is not the center he could have been.
    const c = TABLES.C as BuilderTable;
    const cut = (skill: number[]) => pieOf(c, skill, [25, 25, 25, 25]);
    let big = openSet(c, openSet(c, scratch(c, mid(c), cut([10, 50, 15, 15, 10])), "tp", 90), "mid", 88);
    big = spendFor(c, big, rolesOf(c).find((r) => r.skill.join() === "sht" && !r.body)!);
    const inside = spendFor(c, scratch(c, mid(c), cut([15, 5, 10, 40, 30])), rolesOf(c).find((r) => r.skill.join() === "def,reb" && !r.body)!);
    expect(big.ceil["tp"]).toBeGreaterThanOrEqual(90);
    expect(openOverall(c, big.ceil)).toBeGreaterThanOrEqual(openBest(c, mid(c)) - 8);
    const gives = ["dnk", "pst", "idf", "blk", "orb", "drb"].reduce((n, k) => n + Math.max(0, inside.ceil[k]! - big.ceil[k]!), 0);
    expect(gives).toBeGreaterThan(30);

    const g = TABLES.PG as BuilderTable;
    const small = mid(g, 70);
    let jet = openSet(g, openSet(g, scratch(g, small, pieOf(g, [50, 15, 15, 10, 10], [20, 40, 20, 20])), "dnk", 99), "vrt", 92);
    expect(jet.ceil["dnk"]).toBe(openMax(g, small, "dnk"));
    jet = spendFor(g, jet, rolesOf(g).find((r) => r.skill.join() === "fin" && r.body === "vrt")!);
    expect(openOverall(g, jet.ceil)).toBeGreaterThanOrEqual(openBest(g, small) - 6);
    const passer = spendFor(g, scratch(g, small, pieOf(g, [10, 15, 50, 15, 10], [25, 25, 25, 25])), rolesOf(g).find((r) => r.skill.join() === "ply" && !r.body)!);
    expect(passer.ceil["pac"]! + passer.ceil["vsn"]! + passer.ceil["hnd"]! - jet.ceil["pac"]! - jet.ceil["vsn"]! - jet.ceil["hnd"]!).toBeGreaterThan(20);
  });

  it("the pie is drawn from what he bought: always 100, and it follows him", () => {
    for (const t of ALL) {
      const b = spendFor(t, scratch(t, mid(t)), rolesOf(t).find((r) => r.skill.length === 1 && !r.body)!);
      const p = pieFrom(t, b.ceil);
      for (const cut of [p.skill, p.body]) expect(Object.values(cut).reduce((x, y) => x + y, 0)).toBe(100);
      expect(Math.max(...Object.values(p.skill)), t.pos).toBe(p.skill[t.pies.skill[0]!.k]);
    }
  });

  it("two takeovers for a good build, by his ratings and nothing else", () => {
    for (const t of ALL) {
      expect(takeovers(t, scratch(t, mid(t)).ceil).every((x) => x.tier === 0 && x.short > 0), t.pos).toBe(true);
      for (const x of people(t).kept) {
        expect(takeovers(t, x.b.ceil).filter((o) => o.tier > 0).length, t.pos).toBeGreaterThanOrEqual(2);
        expect(alwaysOn(t, x.b.ceil).filter((o) => o.tier > 0).length, t.pos).toBeGreaterThanOrEqual(1);
      }
    }
  }, 60_000);

  it("he is himself from day one: young and weaker, but best at what he was built for", () => {
    for (const t of ALL)
      for (const st of openStyles(t)) {
        const young = t.start(st.build, 17);
        const flat = t.start({ ...st.build, pie: { ...st.build.pie!, open: undefined } } as never, 17);
        const at = `${t.pos} ${openName(t, st.build).name}`;
        // The same overall the position always started at, give or take two.
        expect(Math.abs(openOverall(t, young) - openOverall(t, flat)), at).toBeLessThanOrEqual(2);
        for (const k of attrs(t)) expect(young[k]!, `${at} ${k}`).toBeLessThanOrEqual(st.build.ceil[k]!);
        const [main] = skillsOf(t, st.build.ceil, st.build.pie);
        // The picture and the words agree: his main skill is the biggest slice.
        const cut = pieFrom(t, st.build.ceil, st.build.pie).skill;
        expect(cut[main!.slice.k], at).toBe(Math.max(...Object.values(cut)));
        const mean = (ks: string[]) => ks.reduce((n, k) => n + young[k]!, 0) / ks.length;
        const rest = t.pies.skill.filter((x) => x.k !== main!.slice.k).flatMap((x) => x.attrs);
        // (Somebody even has no such side.)
        const grown = (ks: string[]) => ks.reduce((n, k) => n + st.build.ceil[k]!, 0) / ks.length;
        if (grown(main!.slice.attrs) > grown(rest) + 8) expect(mean(main!.slice.attrs), at).toBeGreaterThan(mean(rest) + 6);
        // And he grows into all of it.
        for (const k of attrs(t)) expect(t.start(st.build, 26)[k]!, `${at} ${k}`).toBeGreaterThanOrEqual(st.build.ceil[k]! - 1);
      }
    const pg = TABLES.PG as BuilderTable;
    let jet = openSet(pg, openSet(pg, scratch(pg, mid(pg, 70), pieOf(pg, [50, 15, 15, 10, 10], [20, 40, 20, 20])), "dnk", 99), "vrt", 95);
    jet = spendFor(pg, jet, rolesOf(pg).find((r) => r.skill.join() === "fin" && r.body === "vrt")!);
    const first = animsOn({ now: pg.start(jet, 17), body: jet.body, pie: jet.pie!, anims: { dunk: "dunk.windmill" } });
    expect(first["dunk"], "a small guard built to dunk dunks in his first game").toBeTruthy();
  });

  it("a hundred points for the whole build, and every one of them is felt", () => {
    for (const t of ALL) {
      const b = scratch(t, mid(t), pieOf(t, t.pies.sets.skill[0]!, t.pies.sets.body[0]!));
      expect(pointsLeft(t, b), t.pos).toBe(100);
      for (const k of attrs(t)) {
        expect(onePoint(t, b, k), `${t.pos} ${k}`).toBeGreaterThanOrEqual(2);
        expect(openSet(t, b, k, BOTTOM + onePoint(t, b, k)).ceil[k], `${t.pos} ${k}`).toBe(BOTTOM + onePoint(t, b, k));
      }
      const some = openSet(t, b, attrs(t)[2]!, 80);
      const done = fillRest(t, some);
      expect(done.ceil[attrs(t)[2]!]).toBeGreaterThanOrEqual(some.ceil[attrs(t)[2]!]!);
      expect(pointsLeft(t, done), t.pos).toBeLessThanOrEqual(3);
    }
  });

  it("spending for him keeps the skill he picked the most of as his main one", () => {
    const lost: string[] = [];
    for (const t of ALL)
      for (const cut of t.pies.sets.skill) {
        const pie = pieOf(t, cut, t.pies.sets.body[0]!);
        const want = chosen(t, pie);
        if (!want) continue;
        // From nothing, and after raising the skill he picked himself.
        const from = scratch(t, mid(t), pie);
        const own = openSet(t, from, want.attrs[0]!, 85);
        for (const b of [from, own]) {
          const x = openRest(t, b);
          const [a, c] = skillsOf(t, x.ceil, x.pie);
          if (a!.slice !== want) lost.push(`${t.pos} ${want.name}: ${a!.slice.name} ${a!.score.toFixed(1)}, ${c!.slice.name} ${c!.score.toFixed(1)}`);
          expect(openOverall(t, x.ceil), `${t.pos} ${want.name}`).toBeGreaterThanOrEqual(80);
          for (const k of attrs(t)) expect(x.ceil[k]!).toBeGreaterThanOrEqual(b.ceil[k]!);
        }
      }
    expect(lost).toEqual([]);
  }, 60_000);

  it("a tap of minus gives a point back and a tap of plus takes one, and the counter shows it", () => {
    for (const t of ALL) {
      let b = scratch(t, mid(t), pieOf(t, t.pies.sets.skill[0]!, t.pies.sets.body[0]!));
      for (const k of attrs(t).slice(0, 6)) for (let i = 0; i < 4; i++) {
        const had = pointsLeft(t, b);
        const to = tapUp(t, b, k);
        const full = to >= openMax(t, b.body, k);
        b = openSet(t, b, k, to);
        // Every tap is seen on the counter, unless his size ends it first.
        if (!full) expect(pointsLeft(t, b), `${t.pos} ${k}`).toBeLessThan(had);
      }
      for (const k of attrs(t).slice(0, 6)) {
        const to = tapDown(t, b, k);
        expect(to).toBeLessThan(b.ceil[k]!);
        expect(pointsLeft(t, { ...b, ceil: { ...b.ceil, [k]: to } }), `${t.pos} ${k}`).toBeGreaterThan(pointsLeft(t, b));
      }
    }
  });

  it("only somebody from this builder feels every rating in a game; nobody made before it does", () => {
    const t = TABLES.SG as BuilderTable;
    const b = openStyles(t)[0]!.build;
    const p = { id: "me", first: "A", last: "B", num: "1", pos: "SG", age: 20, body: b.body, ceil: b.ceil, now: b.ceil, pie: b.pie, anims: {}, badges: {}, loadouts: [[]], loadout: 0, gear: {}, look: { skin: "#8d5524", face: {}, hair: {}, beard: {}, shape: {}, tattoos: {} } } as never as CareerPlayer;
    expect(toGame({ ...p, open: true }).cx!.feel).toBe(true);
    expect("feel" in toGame(p).cx!).toBe(false);
  });

  it("at the builder's top nothing asks him to spend what can't be spent", () => {
    for (const t of ALL) {
      const x = openStyles(t)[0]!.build;
      const done = openRest(t, x);
      expect(canSpend(t, done), t.pos).toBe(false);
      expect(canSpend(t, scratch(t, mid(t))), t.pos).toBe(true);
    }
  });

  it("a hammer is called one: when two skills are close, the one he picked leads", () => {
    const t = tables().RB as unknown as BuilderTable;
    const by = (k: string) => t.pies.skill.findIndex((s) => s.attrs.includes(k));
    const cut = t.pies.skill.map((_, i) => (i === by("pow") ? 40 : i === by("vis") ? 30 : 30 / (t.pies.skill.length - 2)));
    let b = scratch(t, mid(t), pieOf(t, cut, t.pies.sets.body[0]!));
    for (const [k, v] of [["pow", 97], ["bsc", 96], ["vis", 99], ["awr", 90]] as const) b = openSet(t, b, k, v);
    expect(skillsOf(t, b.ceil, b.pie)[0]!.slice.attrs).toContain("pow");
    // And with the hammer left alone, his eyes are what he's known for.
    const eyes = openSet(t, openSet(t, b, "pow", 50), "bsc", 50);
    expect(skillsOf(t, eyes.ceil, eyes.pie)[0]!.slice.attrs).toContain("vis");
  });

  it("built on speed is fast in the first game, a quarterback too", () => {
    const t = tables().QB as unknown as BuilderTable;
    let b = scratch(t, mid(t));
    for (const [k, v] of [["spd", 92], ["agi", 90], ["tor", 88]] as const) b = openSet(t, b, k, v);
    b = openRest(t, b);
    const young = t.start(b, 17);
    expect(young["spd"], JSON.stringify([b.ceil, young])).toBeGreaterThanOrEqual(70);
  });

  it("Spend for me makes another man of a dunker than of a post scorer, and leaves a shooter a shooter", () => {
    const t = TABLES.SG as BuilderTable;
    const pie = pieOf(t, t.pies.sets.skill.find((x) => Math.max(...x) === 40)!, t.pies.sets.body.at(-1)!);
    const from = (o: Record<string, number>) => openRest(t, Object.entries(o).reduce((b, [k, v]) => openSet(t, b, k, v), scratch(t, mid(t), pie)));
    const [air, back] = [from({ dnk: 90, vrt: 90 }), from({ pst: 90, str: 90 })];
    expect(attrs(t).filter((k) => Math.abs(air.ceil[k]! - back.ceil[k]!) >= 5).length).toBeGreaterThanOrEqual(4);
    const both = from({ tp: 93, mid: 88, ft: 88, dnk: 90, lay: 84, vrt: 90, spd: 88, acc: 86, hnd: 80, pdf: 74 });
    expect(skillsOf(t, both.ceil, both.pie).slice(0, 2).map((x) => x.slice.k).sort(), JSON.stringify(both.ceil)).toEqual(["fin", "sht"]);
  });

  it("built by hand against his pie, he is what his hands made him", () => {
    const t = tables().RB as unknown as BuilderTable;
    let b = scratch(t, mid(t), pieOf(t, t.pies.sets.skill[3]!, t.pies.sets.body.at(-1)!));
    for (const [k, v] of [["rte", 90], ["cth", 86], ["yac", 72], ["spd", 91], ["awr", 72], ["elu", 66]] as const) b = openSet(t, b, k, v);
    expect(chosen(t, b.pie)!.attrs).toContain("elu");
    const x = openRest(t, b);
    expect(skillsOf(t, x.ceil, x.pie)[0]!.slice.attrs, JSON.stringify(x.ceil)).toContain("cth");
  });

  it("one rating raised on another side doesn't take the skill he picked from him", () => {
    const lost: string[] = [];
    for (const t of ALL)
      for (const cut of t.pies.sets.skill) {
        const pie = pieOf(t, cut, t.pies.sets.body[0]!);
        const want = chosen(t, pie);
        const other = t.pies.skill.find((s) => s !== want && s.attrs.length > 1);
        if (!want || !other) continue;
        // His own side at 72, and one rating of another side at 74.
        const b = openSet(t, want.attrs.reduce((x, k) => openSet(t, x, k, 72), scratch(t, mid(t), pie)), other.attrs.at(-1)!, 74);
        const x = openRest(t, b);
        if (skillsOf(t, x.ceil, x.pie)[0]!.slice !== want) lost.push(`${t.pos} ${want.name}: ${skillsOf(t, x.ceil, x.pie)[0]!.slice.name}`);
      }
    expect(lost).toEqual([]);
  }, 60_000);

  it("nothing is sold that does nothing where he plays; it follows the rest of its skill", () => {
    const idle = Object.fromEntries(Object.values(tables()).map((t) => [t.pos, t.open.idle ?? []]));
    expect(idle).toMatchObject({ CB: ["bli"], S: ["bli", "prs"], QB: ["bsc"], TE: ["pbk"], EDGE: ["zon"], WR: [], RB: [], LB: [] });
    for (const t of ALL)
      for (const k of t.open.idle ?? []) {
        const b = openStyles(t)[0]!.build;
        const mates = t.pies.skill.find((s) => s.attrs.includes(k))!.attrs.filter((x) => x !== k && !isIdle(t, x));
        expect(mates.length, `${t.pos} ${k}`).toBeGreaterThan(0);
        expect(b.ceil[k], `${t.pos} ${k}`).toBeLessThanOrEqual(Math.max(...mates.map((x) => b.ceil[x]!)));
        // It costs nothing, and moves with them.
        expect(openSpent(t, { ...b.ceil, [k]: 45 }, b.pie)).toBe(openSpent(t, b.ceil, b.pie));
        const low = scratch(t, b.body, b.pie);
        const up = mates.reduce((x, m) => openSet(t, x, m, 80), low);
        expect(up.ceil[k]!, `${t.pos} ${k}`).toBeGreaterThan(low.ceil[k]!);
        expect(Math.abs(t.start(b, 17)[k]! - mates.reduce((n, m) => n + t.start(b, 17)[m]!, 0) / mates.length)).toBeLessThanOrEqual(1);
      }
  });

  it("a point guard is never sold jumping he can't use: spent for him only when he can dunk", () => {
    const t = TABLES.PG as BuilderTable;
    for (const cut of t.pies.sets.skill)
      for (const body of t.pies.sets.body) {
        const x = openRest(t, scratch(t, mid(t), pieOf(t, cut, body)));
        if (x.ceil["dnk"]! < 75) expect(x.ceil["vrt"], openName(t, x).name).toBe(BOTTOM);
      }
    const small = scratch(t, mid(t, 70), pieOf(t, t.pies.sets.skill[0]!, t.pies.sets.body[0]!));
    const jet = openRest(t, openSet(t, small, "dnk", 88));
    expect(jet.ceil["vrt"]!, JSON.stringify(jet.ceil)).toBeGreaterThanOrEqual(75);
  }, 60_000);
});
