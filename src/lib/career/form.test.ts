import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerPlayer, CareerSave, CareerSport, GameResult } from "./contract";
import { ovrOf, simGame, type Kit } from "./core";
import { formAfter, formOf, handOf, openTo, SKIP_FORM } from "./form";
import { growFrom, place } from "./math";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
const kits = {} as Record<CareerSport, Kit>;
beforeAll(async () => {
  const [ne, nw, be, bw, bset, w] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nba/engine"), import("./nba/world"), import("./nba/world/league"), import("./nfl/world/world")]);
  bset.givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
  w.setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: [] };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: [] };
}, 60_000);
const man = (form?: number) => ({ ...structuredClone(old["open: nfl college"]!.player), ...(form === undefined ? {} : { form }) }) as CareerPlayer;
const game = (p: CareerPlayer, hand: number): GameResult => {
  const [lazy, good] = kits.nfl.engine.growth.hand!.of[p.pos]!;
  return { mode: "full", won: true, score: [20, 10], stats: {}, grade: 70, plays: 40, badgeXp: {}, fired: {}, wear: 0, moments: [], growth: [{ group: "phy", amount: 20 }, { group: "men", amount: 20 }], hand: { v: lazy + (good - lazy) * hand, n: 40 } };
};

describe("how he plays", () => {
  it("is read on a scale from a lazy thumb to a good one, and a skipped game has none", () => {
    const p = man(), rule = kits.nfl.engine.growth.hand!;
    expect(handOf(p, game(p, 0), rule)).toBeCloseTo(0);
    expect(handOf(p, game(p, 1), rule)).toBeCloseTo(1);
    expect(handOf(p, { ...game(p, 1), mode: "sim" }, rule)).toBeNull();
  });
  it("form follows it, a game at a time, and skipping drifts toward a little under ordinary", () => {
    const rule = kits.nfl.engine.growth.hand!, p = man(0.5);
    expect(formAfter(p, game(p, 1), rule, "college")!).toBeGreaterThan(0.5);
    expect(formAfter(p, game(p, 0), rule, "college")!).toBeLessThan(0.5);
    const skipped = formAfter(p, { mode: "sim" }, rule, "college")!;
    expect(skipped).toBeLessThan(0.5);
    expect(skipped).toBeGreaterThan(SKIP_FORM);
  });
  it("the last points of a ceiling open with form, and nothing he has is taken", () => {
    const kit = kits.nfl.engine, p = man(0), k = Object.keys(p.now).find((x) => p.ceil[x]! - p.now[x]! > 12)!;
    const lazy = openTo(p, kit), good = openTo({ ...p, form: 1 }, kit);
    expect(good[k]).toBe(p.ceil[k]);
    expect(lazy[k]).toBe(p.ceil[k]! - (kit.growth.hand!.shutAt?.[p.pos] ?? kit.growth.hand!.shut));
    for (const a of Object.keys(p.now)) expect(lazy[a]!).toBeGreaterThanOrEqual(p.now[a]!);
    // A rating already past what is open stays where it is.
    const high = { ...p, now: { ...p.now, [k]: p.ceil[k]! - 1 } };
    expect(openTo(high, kit)[k]).toBe(p.ceil[k]! - 1);
    expect(place({ ...high, points: 1 }, k, openTo(high, kit)).points).toBe(1);
  });
  it("a good game teaches more than a lazy one, and a career's ceilings are never rewritten", () => {
    const k = kits.nfl, m = man(0.5), p = { ...m, now: Object.fromEntries(Object.entries(m.now).map(([a, v]) => [a, Math.min(v, m.ceil[a]! - 20)])), part: {} }, total = (x: CareerPlayer) => Object.keys(x.now).reduce((n, a) => n + x.now[a]! + (x.part[a] ?? 0), 0);
    const good = growFrom(p, game(p, 1), k.engine, {}, true, "college").player, lazy = growFrom(p, game(p, 0), k.engine, {}, true, "college").player;
    expect(total(good)).toBeGreaterThan(total(lazy));
    expect(good.ceil).toEqual(p.ceil);
    expect(formOf(good)).toBeGreaterThan(formOf(lazy));
    // Without the arcade look nothing of it happens.
    expect(growFrom(p, game(p, 1), k.engine, {}, false, "college").player.form).toBe(p.form);
  });
  it("old careers lose nothing, whatever they skip", () => {
    for (const name of ["open: nfl college", "plain: nfl school", "v0: nfl school", "open: nba school"]) {
      let s = structuredClone(old[name]!);
      const k = kits[s.sport];
      for (let n = 0; n < 6; n++) {
        const t = k.world.now(s.world, s.player).todos.find((x) => x.kind === "game");
        if (!t) break;
        const before = s.player, out = simGame(k, s, t.id, { show: true });
        for (const a of Object.keys(before.now)) expect(out.save.player.now[a]!, `${name} ${a}`).toBeGreaterThanOrEqual(before.now[a]!);
        expect(ovrOf(k, out.save.player)).toBeGreaterThanOrEqual(ovrOf(k, before));
        expect(out.save.player.ceil).toEqual(before.ceil);
        s = out.save;
      }
    }
  }, 60_000);
});
