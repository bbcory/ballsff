import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerPlayer, CareerSave, CareerSport } from "./contract";
import { act, ovrOf, simGame, type Kit } from "./core";
import { lessonOf } from "./math";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
const kits = {} as Record<CareerSport, Kit>;
beforeAll(async () => {
  const [ne, nw, be, bw, bset, w] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nba/engine"), import("./nba/world"), import("./nba/world/league"), import("./nfl/world/world")]);
  bset.givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
  w.setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: [] };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: [] };
}, 60_000);
const man = (now: Record<string, number>, ceil: Record<string, number>, part: Record<string, number> = {}) => ({ now, ceil, part }) as unknown as CareerPlayer;

describe("one lesson a game", () => {
  it("everything goes to one rating he used a lot, the one nearest to its next point", () => {
    const p = man({ a: 60, b: 60, c: 60 }, { a: 90, b: 90, c: 90 }, { a: 0.2, b: 0.7, c: 0.9 });
    // (c is nearer still, but he hardly used it tonight.)
    const out = lessonOf(p, { a: 2, b: 1.5, c: 0.1 }, 0.8);
    expect(Object.keys(out)).toEqual(["b"]);
    expect(out["b"]).toBeCloseTo(3.6 * 0.8);
  });
  it("one that is as high as it goes is left out, and what is left over goes to the next", () => {
    expect(Object.keys(lessonOf(man({ a: 90, b: 60 }, { a: 90, b: 90 }), { a: 5, b: 1 }, 1))).toEqual(["b"]);
    const out = lessonOf(man({ a: 89, b: 60 }, { a: 90, b: 90 }, { a: 0.9 }), { a: 30, b: 20 }, 1);
    expect(out["a"]!).toBeLessThan(3);
    expect(out["a"]! + out["b"]!).toBeCloseTo(50);
    expect(lessonOf(man({ a: 90 }, { a: 90 }), { a: 5 }, 1)).toEqual({});
  });
  it("football's old careers: with the arcade look a game more often moves a rating, never past its ceiling; without it nothing is different", () => {
    let [show, was, games] = [0, 0, 0];
    for (const name of ["open: nfl school", "open: nfl college", "open: nfl benched", "plain: nfl school", "v0: nfl school"]) {
      for (const on of [true, false]) {
        let s = structuredClone(old[name]!);
        const k = kits.nfl;
        for (let n = 0; n < 14; n++) {
          const t = k.world.now(s.world, s.player).todos.find((x) => x.id !== "skip");
          if (!t) break;
          if (t.kind !== "game") {
            s = act(k, s, t.id, { score: 60, option: t.options?.find((o) => !o.locked && !/retire/.test(o.id))?.id ?? "" }, { show: on }).save;
            continue;
          }
          const out = simGame(k, s, t.id, { show: on }), before = s.player;
          const up = Object.keys(before.now).filter((a) => out.save.player.now[a]! > before.now[a]!);
          if (on) (games++, (show += up.length ? 1 : 0), expect(up.length, "a lesson, not five").toBeLessThanOrEqual(2));
          else was += up.length ? 1 : 0;
          for (const a of up) expect(out.save.player.now[a]!).toBeLessThanOrEqual(out.save.player.ceil[a]!);
          expect(ovrOf(k, out.save.player)).toBeGreaterThanOrEqual(ovrOf(k, before));
          s = out.save;
        }
      }
    }
    expect(games).toBeGreaterThan(15);
    expect(show).toBeGreaterThan(was);
  }, 60_000);
  it("basketball grows as it always has", () => {
    expect(kits.nba.engine.growth.lesson).toBeUndefined();
    const s = old["open: nba school"]!, k = kits.nba;
    const t = k.world.now(s.world, s.player).todos.find((x) => x.kind === "game");
    if (t) expect(simGame(k, s, t.id, { show: true }).save.player.now).toEqual(simGame(k, s, t.id).save.player.now);
  });
});
