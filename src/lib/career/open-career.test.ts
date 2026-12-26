/** Career — somebody made in the open builder lives a whole career, in both sports: high school, the draft, the pros. One number for him all the way. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerPlayer, CareerPos, CareerSave, CareerSport } from "./contract";
import { act, newCareer, ovrOf, simGame, type Kit } from "./core";
import { blankBuild } from "./math";
import { openLeft, openMax, openStyles, scratch, spendFor, rolesOf } from "./open";
import { pieOf } from "./pie";

const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const kits = {} as Record<CareerSport, Kit>;
const number = {} as Record<CareerSport, (p: CareerPlayer) => number>;
beforeAll(async () => {
  const [ne, nw, nset, be, bw, bset, nr, br] = await Promise.all([import("./nfl/engine"), import("./nfl/world"), import("./nfl/world/world"), import("./nba/engine"), import("./nba/world"), import("./nba/world/league"), import("./nfl/world/roster"), import("./nba/world/ratings")]);
  nset.setPack(pack("nfl.v7.json"));
  bset.givePack(pack("nba.v1.json"));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: [] };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: [] };
  number.nfl = nr.overallNow;
  number.nba = br.overall;
}, 60_000);

const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} } as never;
function make(sport: CareerSport, pos: CareerPos): CareerSave {
  const k = kits[sport], t = k.engine.tables[pos]!;
  const odd = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill.at(-2)!, t.pies.sets.body[2]!)), rolesOf(t)[7]!);
  return newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Akron", origin: k.world.origins[0]!.id, build: pos === "PG" || pos === "QB" ? odd : openStyles(t)[0]!.build, look, gear: { home: {} } }, 2026, 11, 1);
}
/** Every place in his world that keeps an overall for him. */
function kept(world: unknown, id: string): number[] {
  const out: number[] = [], seen = new Set<object>();
  const walk = (x: unknown) => {
    if (!x || typeof x !== "object" || seen.has(x)) return;
    seen.add(x);
    const o = x as { id?: unknown; ovr?: unknown; a?: unknown };
    if (o.id === id && typeof o.ovr === "number" && o.a) out.push(o.ovr);
    for (const v of Object.values(x)) walk(v);
  };
  walk(world);
  return out;
}

describe("a career from the open builder", () => {
  for (const [sport, list] of [["nfl", ["QB", "CB"]], ["nba", ["PG"]]] as const)
    it(`${sport}: from high school to the pros, with one overall for him everywhere`, () => {
      const k = kits[sport];
      for (const pos of list) {
        let s = make(sport, pos);
        const t = k.engine.tables[pos]!;
        expect(s.player.open && s.player.pie?.open, pos).toBe(true);
        const stages = new Set<string>();
        for (let i = 0; i < 900 && (k.world.history(s.world).filter((l) => l.stage === "pro").length < 2); i++) {
          const now = k.world.now(s.world, s.player);
          stages.add(now.stage);
          const todo = now.todos[0];
          if (!todo) break;
          s = todo.kind === "game" ? simGame(k, s, todo.id).save : act(k, s, todo.id, { option: todo.options?.find((o) => !o.locked)?.id, score: 70 } as never).save;
          // The number on the screen and the number the world judges him by, always the same one.
          expect(number[sport](s.player), `${pos} step ${i}`).toBe(ovrOf(k, s.player));
        }
        expect([...stages], pos).toContain("pro");
        const mine = kept(s.world, s.player.id.startsWith("me-") ? s.player.id : `me-${s.player.id}`);
        expect(mine.length, `${pos}: he is in his team's books`).toBeGreaterThan(0);
        for (const v of mine) expect(Math.abs(v - ovrOf(k, s.player)), `${pos}: ${mine} against ${ovrOf(k, s.player)}`).toBeLessThanOrEqual(1);
        // He never passes what his size allows, and what he built still adds up.
        for (const a of Object.keys(s.player.ceil)) if (t.attrName[a]) expect(s.player.ceil[a]!, `${pos} ${a}`).toBeLessThanOrEqual(openMax(t, s.player.body, a));
        expect(openLeft(t, { ceil: s.player.ceil, pie: s.player.pie! }), pos).toBeGreaterThan(-200);
      }
    }, 240_000);
});
