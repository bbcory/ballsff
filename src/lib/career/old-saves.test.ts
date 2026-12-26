/** Players made before the builder changed (old-saves.json, Dec 25, 2026): they load, and nobody loses a thing. And what the new top does. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { categories } from "./badge-points";
import { CAREER_POSITIONS, type BuilderTable, type CareerPlayer, type CareerSave, type CareerSport, type Ratings } from "./contract";
import { act, newCareer, ovrOf, simGame, type Kit } from "./core";
import { attrsOf, bestOverall, blankBuild, breakthrough, buildOf, BUILDER_TOP, capOf, fillRest, left, maxOf, place, poolOf, raiseMax, retoolOk, setCeil, settle, spendBest } from "./math";
import { abilitiesOf, pieOf } from "./pie";

interface Old { kind: string; player: CareerPlayer; was: { overall: number; limit: number; max: Ratings; raise: Ratings; points: number; best: number | null; takeover: string | null; second: string | null; badges: Record<string, number> } }
const old = JSON.parse(readFileSync("src/lib/career/old-saves.json", "utf8")) as { players: Old[]; saves: CareerSave[] };
const kits = {} as Record<CareerSport, Kit>;
beforeAll(async () => {
  const [ne, nw, be, bw, bset] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nba/engine"), import("./nba/world"), import("./nba/world/league")]);
  bset.givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: [] };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: [] };
}, 60_000);
const tableOf = (p: Pick<CareerPlayer, "sport" | "pos">) => kits[p.sport].engine.tables[p.pos]!;
const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
const make = (sport: CareerSport, t: BuilderTable, build = t.starters[0]!.build) => newCareer(kits[sport], sport, 0, { first: "New", last: "Man", num: "1", town: "Town", origin: kits[sport].world.origins[0]!.id, build, look: look as never, gear: {} }, 2026, 5, 0);

describe("players made before the builder had a top", () => {
  it("there's one of every kind at every position", () => {
    expect(old.players.length).toBe((CAREER_POSITIONS.nba.length + CAREER_POSITIONS.nfl.length) * 3);
    expect(Math.max(...old.players.map((x) => x.was.limit))).toBeGreaterThan(BUILDER_TOP);
  });
  it("keep every rating, limit, ability and badge point, or have more", () => {
    for (const { kind, player: p, was } of old.players) {
      const at = `${p.pos} ${kind}`;
      const t = tableOf(p);
      expect(capOf(p), at).toBe(99);
      expect(ovrOf(kits[p.sport], p), at).toBe(was.overall);
      expect(t.overall(p.ceil), at).toBe(was.limit);
      for (const k of attrsOf(t)) {
        expect(maxOf(t, p.body, k, p.pie), `${at} ${k}`).toBeGreaterThanOrEqual(was.max[k]!);
        expect(raiseMax(t, p, k), `${at} ${k}`).toBeGreaterThanOrEqual(was.raise[k]!);
      }
      expect(Math.round(poolOf(t, buildOf(p))), at).toBeGreaterThanOrEqual(was.points);
      if (p.pie) {
        expect(abilitiesOf(t, p.pie).main.ability.id, at).toBe(was.takeover);
        expect(abilitiesOf(t, p.pie).second.ability.id, at).toBe(was.second);
        expect(bestOverall(t, { ...buildOf(p) }), at).toBeGreaterThanOrEqual(was.best!);
      }
      for (const c of categories(t, p, kits[p.sport].engine.badges)) expect(c.max, `${at} ${c.k}`).toBeGreaterThanOrEqual(was.badges[c.k]!);
    }
  });
  it("can still train, raise a limit and re-tool, past 95 too", () => {
    for (const { kind, player: p } of old.players) {
      const t = tableOf(p);
      const at = `${p.pos} ${kind}`;
      const k = attrsOf(t).find((x) => p.ceil[x]! < raiseMax(t, p, x))!;
      expect(breakthrough(p, k, t).ceil[k], at).toBeGreaterThan(p.ceil[k]!);
      const low = attrsOf(t).find((x) => p.now[x]! < p.ceil[x]!);
      if (low) expect(place(p, low).points, at).toBe(p.points - 1);
      const was = buildOf(p);
      expect(retoolOk(t, was, was), at).toBe(true);
    }
  });
  it("an old save goes on from where it was", () => {
    for (const s0 of old.saves) {
      const k = kits[s0.sport];
      let s = structuredClone(s0);
      for (let i = 0; i < 6; i++) {
        const todo = k.world.now(s.world, s.player).todos[0]!;
        s = todo.kind === "game" ? simGame(k, s, todo.id).save : act(k, s, todo.id, { option: todo.options?.find((o) => !o.locked)?.id, score: 60 } as never).save;
      }
      expect(s.player.marks).toBeUndefined();
      for (const a of Object.keys(s0.player.ceil)) expect(s.player.ceil[a], a).toBeGreaterThanOrEqual(s0.player.ceil[a]!);
      for (const a of Object.keys(s0.player.now)) expect(s.player.now[a], a).toBeGreaterThanOrEqual(s0.player.now[a]!);
    }
  });
});

describe("the builder's top", () => {
  it("is 95 everywhere, can be reached at every position, and no spending gets past it", () => {
    for (const sport of ["nba", "nfl"] as const)
      for (const pos of CAREER_POSITIONS[sport]) {
        const t = kits[sport].engine.tables[pos]!;
        let top = 0;
        const [lo, hi] = t.height;
        for (const ht of [lo, Math.round((lo + hi) / 2), hi])
          for (const c of t.pies.sets.skill) {
            const [wl, wh] = t.weight(ht);
            const b = blankBuild(t, { ht, wt: Math.round((wl + wh) / 2), arm: t.arm(ht)[1], hand: "right" }, pieOf(t, c, t.pies.sets.body[5]!));
            const best = spendBest(t, b);
            const o = t.overall(best.ceil);
            expect(left(t, best), `${pos} ${c}`).toBeGreaterThanOrEqual(-0.01);
            expect(settle(t, best).ceil, `${pos} ${c}`).toEqual(best.ceil);
            expect(bestOverall(t, b), `${pos} ${c}`).toBeGreaterThanOrEqual(o);
            // Whatever else he pushes, the sliders stop there.
            let more = best;
            for (const k of attrsOf(t)) more = setCeil(t, more, k, 99);
            expect(t.overall(more.ceil), `${pos} ${c}`).toBeLessThanOrEqual(BUILDER_TOP);
            expect(t.overall(more.ceil), `${pos} ${c}`).toBeLessThanOrEqual(bestOverall(t, b));
            top = Math.max(top, o);
          }
        expect(top, pos).toBeGreaterThanOrEqual(92);
        expect(top, pos).toBeLessThanOrEqual(BUILDER_TOP);
      }
  }, 120_000);
  it("spending the rest for him never passes it either", () => {
    const t = kits.nba.engine.tables["PG"]!;
    const b = spendBest(t, blankBuild(t, { ht: 69, wt: 180, arm: 73, hand: "right" }, pieOf(t, [10, 15, 40, 30, 5], [40, 15, 15, 30])));
    expect(t.overall(b.ceil)).toBe(BUILDER_TOP);
    expect(t.overall(fillRest(t, b).ceil)).toBeLessThanOrEqual(BUILDER_TOP);
  });
  it("a new player stops at 95 however many raises he has, and each mark is worth one more", () => {
    const t = kits.nba.engine.tables["PG"]!;
    const b = spendBest(t, blankBuild(t, { ht: 69, wt: 180, arm: 73, hand: "right" }, pieOf(t, [10, 15, 40, 30, 5], [40, 15, 15, 30])));
    const all = (marks: string[]) => {
      let p: CareerPlayer = { ...make("nba", t, b).player, marks, breaks: 400 };
      for (let i = 0; i < 12; i++) for (const k of attrsOf(t)) p = breakthrough(p, k, t);
      return { ...p, now: { ...p.ceil } };
    };
    expect(make("nba", t, b).player.marks).toEqual([]);
    for (const [marks, top] of [[[], 95], [["a"], 96], [["a", "a"], 96], [["a", "b", "c", "d"], 99]] as [string[], number][]) {
      const p = all(marks);
      expect(capOf(p)).toBe(top);
      expect(ovrOf(kits.nba, p), marks.join()).toBe(top);
    }
  });
});
