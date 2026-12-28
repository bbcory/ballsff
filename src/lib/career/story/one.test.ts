import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import type { CareerSave, CareerSport } from "../contract";
import { act, newCareer, reply, simGame, type Kit } from "../core";
import { loadScenes } from "./index";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
const kits = {} as Record<CareerSport, Kit>;
beforeAll(async () => {
  const [ne, nw, be, bw, bset, w] = await Promise.all([import("../nfl/engine"), import("../nfl/world"), import("../nba/engine"), import("../nba/world"), import("../nba/world/league"), import("../nfl/world/world")]);
  bset.givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
  w.setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
  kits.nfl = { engine: ne.engine!, world: nw.world!, scenes: await loadScenes("nfl", nw.world!.scenes) };
  kits.nba = { engine: be.engine!, world: bw.world!, scenes: await loadScenes("nba", bw.world!.scenes) };
}, 60_000);
const POS = { nba: ["PG", "SF", "C"], nfl: ["QB", "WR", "CB"] } as const;
function fresh(sport: CareerSport, i: number, one: boolean) {
  const k = kits[sport], t = k.engine.tables[POS[sport][i % 3]!]!, like = old[sport === "nba" ? "open: nba school" : "open: nfl school"]!.player;
  return newCareer(k, sport, 0, { first: "Danny", last: "Okafor", num: "7", town: "Oakland, CA", origin: ["bluechip", "smalltown", "latebloomer", "coachkid"][i % 4]!, build: t.starters[i % t.starters.length]!.build, look: like.look, gear: like.gear }, 2026, 90 + i * 7, 1, one);
}
/** His senior year: what was said after each step. */
function year(sport: CareerSport, i: number, one: boolean) {
  const k = kits[sport], steps: { ids: string[]; game: boolean }[] = [];
  let s = fresh(sport, i, one);
  const hear = (game: boolean) => {
    steps.push({ ids: s.story.queue.map((q) => q.id), game });
    while (s.story.queue[0]) s = reply(k, s, s.story.queue[0].id, s.story.queue[0].choices?.[0]?.id);
  };
  hear(false);
  for (let n = 0; n < 60 && k.world.now(s.world, s.player).stage === "hs"; n++) {
    const t = k.world.now(s.world, s.player).todos[0]!;
    s = t.kind === "game" ? simGame(k, s, t.id, { show: one }).save : act(k, s, t.id, { score: 60, option: t.options?.find((o) => !o.locked)?.id ?? "" }, { show: one }).save;
    hear(t.kind === "game");
  }
  return { steps, s, ids: steps.flatMap((x) => x.ids) };
}

describe("one conversation at a time", () => {
  it.each(["nba", "nfl"] as const)("%s: never two after one step, and the main line still comes", (sport) => {
    const got: Record<string, number> = {};
    for (let i = 0; i < 8; i++) {
      const { steps, ids } = year(sport, i, true);
      for (const x of steps) expect(x.ids.length).toBeLessThanOrEqual(1);
      for (const id of ids) got[id] = (got[id] ?? 0) + 1;
      expect(steps[0]!.ids[0], "the coach (or a parent) first").toMatch(sport === "nba" ? /^nba\.hs\.open-/ : /^nfl\.hs\.open-paper$/);
    }
    const [offer, rival, signing] = sport === "nba" ? ["nba.hs.first-offer", "nba.hs.rival-roommate", "nba.hs.signing"] : ["all.hs.first-offer", "all.hs.rival-intro", "all.hs.signing"];
    expect(got[offer!] ?? 0).toBeGreaterThanOrEqual(6);
    expect(got[rival!] ?? 0).toBe(8);
    expect(got[signing!] ?? 0).toBeGreaterThanOrEqual(6);
  }, 60_000);
  it("the two sports share none of the main line of senior year any more", () => {
    const a = new Set(year("nba", 0, true).ids), b = year("nfl", 0, true).ids;
    expect(b.filter((x) => /\.hs\./.test(x) && a.has(x) && !/group-win|writer-dud|no-offers|coach-goodbye/.test(x))).toEqual([]);
  }, 60_000);
  it("without it, everything is as it was: nobody hears the new ones", () => {
    for (const sport of ["nba", "nfl"] as const) for (let i = 0; i < 4; i++) expect(year(sport, i, false).ids.filter((x) => /open-(chairs|scoreboard|trombone|salt)|roommate|notebook|friend-books|nba\.hs\.(first-offer|signing|rival-card)/.test(x))).toEqual([]);
  }, 60_000);
  it.each(Object.keys(old))("%s: goes on with one at a time, and hears nothing he has already heard in other words", (name) => {
    let s = structuredClone(old[name]!);
    const k = kits[s.sport], had = new Set(Object.keys(s.story.seen));
    for (let q = 0; s.story.queue[0] && q < 9; q++) s = reply(k, s, s.story.queue[0].id, s.story.queue[0].choices?.[0]?.id);
    for (let n = 0; n < 8; n++) {
      const t = k.world.now(s.world, s.player).todos.find((x) => x.id !== "skip");
      if (!t) break;
      s = t.kind === "game" ? simGame(k, s, t.id, { show: true }).save : act(k, s, t.id, { score: 60, option: t.options?.find((o) => !o.locked && !/retire/.test(o.id))?.id ?? t.options?.[0]?.id ?? "" }, { show: true }).save;
      expect(s.story.queue.length).toBeLessThanOrEqual(1);
      for (const q of s.story.queue) { const sc = k.scenes.find((x) => x.id === q.id)!; if (sc.insteadOf) expect(had.has(sc.insteadOf), sc.id).toBe(false); }
      while (s.story.queue[0]) s = reply(k, s, s.story.queue[0].id, s.story.queue[0].choices?.[0]?.id);
    }
  }, 60_000);
});
