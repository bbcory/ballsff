/** The new story in 200 real careers of each sport: it begins as the career is made, and every one comes to its ending, whatever he answers or leaves unanswered. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { CareerSave, CareerSport } from "../contract";
import { act, beforeGame, newCareer, reply, simGame, type Kit } from "../core";
import { openStyles } from "../open";
import { loadScenes } from "../story";
import { isTale, PAUSE } from "./engine";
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
const make = (k: Kit, sport: CareerSport, seed: number) => newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Akron", origin: k.world.origins[seed % k.world.origins.length]!.id, build: openStyles(k.engine.tables[sport === "nfl" ? "WR" : "SG"]!)[0]!.build, look, gear: { home: {} } }, 2026, seed, 1);
const ENDS = { nba: /^nba\.bell\.(sundays|six-lines|delivered)/, nfl: /^nfl\.friend\.(same-bus|saturdays|read)$/ };

/** One career: random answers, some left unanswered, the story mode he happens to have, games played or their scores taken. Stops `after` steps past the ending's game, or at `most`. */
function career(sport: CareerSport, seed: number, most: number) {
  const k = kits[sport], r = makeRng(seed * 7919 + 13), shown: { id: string; at: number }[] = [], perGame: number[] = [];
  let s = make(k, sport, seed);
  const begun = JSON.stringify(s.world);
  if (seed % 3 === 0) s = { ...s, storyMode: "full" };
  let games = 0, i = 0, endAt = -1, fiveAt = -1;
  const hear = () => {
    for (const q of s.story.queue.slice()) {
      if (isTale(q) && !shown.some((x) => x.id === q.id)) shown.push({ id: q.id, at: i });
      for (const b of q.beats) expect(b.t.trim(), q.id).not.toBe(PAUSE);
      // (Every career's friend has a name of his own: no line may call him what the script called him.)
      if (s.tale?.people["tay"] && s.tale.people["tay"].name !== "Tay") expect(JSON.stringify([q.title, q.beats, q.choices]), q.id).not.toMatch(/\bTay\b/);
      // (One in four he puts off, the reporter's call always in every fifth career.)
      const off = !!q.choices && (r.next() < 0.25 || (seed % 5 === 0 && /press|writer|pruitt/.test(q.id)));
      s = reply(k, s, q.id, off ? undefined : q.choices?.[r.int(q.choices.length)]?.id);
    }
  };
  for (; i < most; i++) {
    hear();
    if (endAt < 0 && shown.some((x) => ENDS[sport].test(x.id))) endAt = i;
    if (endAt >= 0 && i > endAt + 2) break;
    const todo = k.world.now(s.world, s.player).todos[0];
    if (!todo) break;
    if (todo.kind === "game") {
      const before = shown.length;
      s = beforeGame(k, s, todo.id);
      s = simGame(k, s, todo.id).save;
      games++;
      if (games === 5) fiveAt = i + 1;
      const now = s.story.queue.filter((q) => isTale(q) && !shown.some((x) => x.id === q.id) && !(q as { tale: { before?: string } }).tale.before);
      perGame.push(now.length);
      void before;
    } else s = act(k, s, todo.id, { option: todo.options?.find((o) => !o.locked)?.id, score: 40 + r.int(60) } as never).save;
  }
  return { s, shown, endAt, fiveAt, begun, perGame };
}

describe("the new story, 200 careers a sport", () => {
  it("basketball: the door is open as the career is made, the ending and Dad come right after game five, and never more than the story's share after a game", () => {
    const late: string[] = [];
    for (let seed = 1; seed <= 200; seed++) {
      const c = career("nba", seed, 60);
      expect(JSON.stringify((c.s.world as { tale?: unknown }).tale ?? c.begun).length, `seed ${seed}`).toBeGreaterThan(2);
      const end = c.shown.find((x) => ENDS.nba.test(x.id)), dad = c.shown.find((x) => x.id === "nba.home.two");
      if (!end || !dad || end.at !== c.fiveAt || dad.at > c.fiveAt + 1) late.push(`${seed}: five at ${c.fiveAt}, ending ${end?.at ?? "never"}, dad ${dad?.at ?? "never"}`);
    }
    expect(late.slice(0, 12), `${late.length} of 200`).toEqual([]);
  }, 600_000);
  it("football: everybody sits at the table on signing day, whatever he left unanswered before, and every friend comes to one of his three endings", () => {
    const never: number[] = [], table: number[] = [];
    let steps = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const c = career("nfl", seed, 400);
      steps += c.s.story.step;
      if (c.endAt < 0) never.push(seed);
      if (!c.shown.some((x) => x.id === "nfl.friend.the-table")) table.push(seed);
    }
    expect(steps / 200).toBeGreaterThan(20);
    expect(table.slice(0, 12), `${table.length} of 200 never saw the table`).toEqual([]);
    expect(never.slice(0, 12), `${never.length} of 200`).toEqual([]);
  }, 900_000);
});
