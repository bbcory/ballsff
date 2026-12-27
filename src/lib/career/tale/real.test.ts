/** The new story in real careers: both sports' own worlds and scenes, a whole high school and on into the pros. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerSave, CareerSport } from "../contract";
import { act, beforeGame, newCareer, reply, simGame, type Kit } from "../core";
import { openStyles } from "../open";
import { loadScenes } from "../story";
import { isTale } from "./engine";
import { loadPacks } from "./packs";

const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const kits = {} as Record<CareerSport, Kit>;
beforeAll(async () => {
  const [ne, nw, nset, be, bw, bset] = await Promise.all([import("../nfl/engine"), import("../nfl/world"), import("../nfl/world/world"), import("../nba/engine"), import("../nba/world"), import("../nba/world/league")]);
  nset.setPack(pack("nfl.v7.json"));
  bset.givePack(pack("nba.v1.json"));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: await loadScenes("nfl", nw.world!.scenes), tale: await loadPacks("nfl") };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: await loadScenes("nba", bw.world!.scenes), tale: await loadPacks("nba") };
}, 60_000);
const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} } as never;
const make = (k: Kit, sport: CareerSport, seed: number) => newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Akron", origin: k.world.origins[0]!.id, build: openStyles(k.engine.tables[sport === "nfl" ? "WR" : "SG"]!)[0]!.build, look, gear: { home: {} } }, 2026, seed, 1);

/** Everything waiting, once each; the first or a later answer. */
function talk(k: Kit, s: CareerSave, turn: number, hear: (id: string, tale: boolean) => void): CareerSave {
  for (const q of s.story.queue.slice()) {
    hear(q.id, isTale(q));
    s = reply(k, s, q.id, q.choices?.[turn % q.choices.length]?.id);
  }
  return s;
}

describe("in a real career", () => {
  for (const sport of ["nba", "nfl"] as const)
    it(`${sport}: the four people are in it, nothing piles up, and it stays a save`, () => {
      const k = kits[sport];
      const all = new Set<string>();
      for (const seed of [11]) {
        let s = make(k, sport, seed);
        expect(s.tale).toBeTruthy();
        expect(s.storyMode).toBe("light");
        if (sport === "nba") s = { ...s, storyMode: "full" };
        for (let i = 0; i < 700 && k.world.history(s.world).filter((l) => l.stage === "pro").length < 1; i++) {
          s = talk(k, s, i, (id, tale) => void (tale && all.add(id)));
          expect(s.story.queue.filter(isTale), `step ${i}`).toEqual([]);
          const todo = k.world.now(s.world, s.player).todos[0];
          if (!todo) break;
          if (todo.kind === "game") {
            s = beforeGame(k, s, todo.id);
            s = simGame(k, s, todo.id).save;
            expect(s.story.queue.length, `after game ${i}`).toBeLessThanOrEqual(3);
          } else s = act(k, s, todo.id, { option: todo.options?.find((o) => !o.locked)?.id, score: 70 } as never).save;
        }
        expect(JSON.parse(JSON.stringify(s.tale))).toEqual(s.tale);
        // The coach in it is the one he has, by name.
        expect(s.tale!.people["promiser"]!.name).not.toBe("Coach");
      }
      for (const t of ["parent", "promise", "press", "kid"]) expect([...all].some((id) => id.startsWith(`all.${t}.`)), t).toBe(true);
    }, 240_000);
});
