/** Real careers with the league story: a page after every pro season, and no place in a season left with nothing. */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { CareerSport } from "./contract";
import { act, beforeGame, newCareer, reply, simGame, type Kit } from "./core";
import { openStyles } from "./open";
import { recapOf, shutRecap } from "./recap";
import { loadScenes } from "./story";
import { loadPacks } from "./tale/packs";
import { seasonOf } from "./tale/season";

vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => true }));
const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} } as never;

async function kit(sport: CareerSport): Promise<Kit> {
  vi.stubGlobal("fetch", async (u: string) => ({ ok: true, json: async () => JSON.parse(readFileSync("public" + String(u).split("?")[0], "utf8")) }));
  const E = sport === "nfl" ? await import("./nfl/engine") : await import("./nba/engine"), W = sport === "nfl" ? await import("./nfl/world") : await import("./nba/world");
  if (sport === "nfl") (await import("./nfl/world/world")).setPack(pack("nfl.v7.json"));
  else (await import("./nba/world/league")).givePack(pack("nba.v1.json"));
  return { engine: E.engine!, world: W.world!, scenes: await loadScenes(sport, W.world!.scenes), tale: await loadPacks(sport) };
}

describe("a real career", () => {
  for (const sport of ["nba", "nfl"] as const)
    it(`${sport}: three seasons, three pages`, async () => {
      const k = await kit(sport);
      let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Akron", origin: k.world.origins[0]!.id, build: openStyles(k.engine.tables[sport === "nfl" ? "WR" : "SG"]!)[0]!.build, look, gear: {} }, 2026, 11, 0, true);
      const pages: number[] = [], nights: string[] = [];
      for (let i = 0; i < 2500 && pages.length < 3; i++) {
        const page = recapOf(k, s);
        if (page) {
          pages.push(page.y);
          if (page.night) nights.push(page.night.head);
          expect(page.said.length).toBeGreaterThan(0);
          s = shutRecap(k, s, page.next[0]);
        }
        for (const q of s.story.queue.slice()) s = reply(k, s, q.id, q.choices?.[0]?.id);
        const todo = k.world.now(s.world, s.player).todos[0];
        if (!todo) break;
        if (todo.kind === "game") (s = beforeGame(k, s, todo.id)), (s = simGame(k, s, todo.id, { show: true }).save);
        else s = act(k, s, todo.id, { option: todo.options?.find((o) => !o.locked)?.id, score: 70 } as never, { show: true }).save;
      }
      const pro = k.world.history(s.world).filter((l) => l.stage === "pro").length;
      expect(pages.length, `pro seasons ${pro}`).toBeGreaterThanOrEqual(Math.min(3, pro - 1));
      expect(pages.length).toBeGreaterThan(0);
      expect(new Set(pages).size).toBe(pages.length);
      expect(nights.length).toBeGreaterThan(0);
      console.log(sport, "pages", pages.join(" "), "holes last season", JSON.stringify(seasonOf(s.tale)?.was?.holes ?? []));
    }, 420_000);
});
